import { describe, expect, it } from "vitest";

import {
	APP_ORIGIN,
	challengeIdOf,
	codeOf,
	emailAddress,
	onlyMessage,
	sessionIdOf,
	signInDependencies,
	tokenOf,
} from "../infrastructure/testing";
import { completeChallengeByCode } from "./complete-challenge-by-code";
import { completeChallengeByLink } from "./complete-challenge-by-link";
import { requestSignIn } from "./request-sign-in";
import { requestSignUp } from "./request-sign-up";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const MINUTE_MS = 60 * 1000;

/** Runs `attempt` `times` times, one after the other, as a person typing codes would. */
async function repeat<T>(times: number, attempt: () => Promise<T>): Promise<T[]> {
	return await Array.from({ length: times }).reduce<Promise<T[]>>(
		async (done) => [...(await done), await attempt()],
		Promise.resolve([]),
	);
}

/** The two lines a failed completion by code logs. */
function failed(reason: string) {
	return [
		{ event: "accounts.complete_challenge", outcome: "failed", reason },
		{ event: "accounts.complete_challenge_by_code", outcome: "failed", durationMs: 0 },
	];
}

function setup() {
	const dependencies = signInDependencies(NOW);
	/** Asks by email, as the browser that holds the challenge id would, and gives back what it got. */
	const ask = async (kind: "sign-up" | "sign-in" = "sign-up") => {
		const request = kind === "sign-up" ? requestSignUp : requestSignIn;
		dependencies.sender.sent.length = 0;
		const result = await request({ email: ADDRESS, appOrigin: APP_ORIGIN }, dependencies);
		const message = onlyMessage(dependencies.sender);
		const code = codeOf(message);
		return {
			challengeId: challengeIdOf(result),
			code,
			wrongCode: code === "000000" ? "000001" : "000000",
			token: tokenOf(message),
		};
	};
	const complete = async (
		challengeId: string | undefined,
		code: string,
		currentSessionId?: string,
	) => await completeChallengeByCode({ challengeId, code, currentSessionId }, dependencies);
	const completeByLink = async (token: string) =>
		await completeChallengeByLink({ token }, dependencies);
	return { ...dependencies, ask, complete, completeByLink };
}

describe("completeChallengeByCode", () => {
	it("signs up with the code in the browser that asked, and starts a session", async () => {
		const { ask, complete, accounts, sessions } = setup();
		const { challengeId, code } = await ask();

		const result = await complete(challengeId, code);

		const account = await accounts.findByEmail(ADDRESS);
		expect(result).toStrictEqual({
			status: "signed-in",
			sessionId: sessionIdOf(result),
			accountId: account?.id,
		});
		expect(sessions.all).toMatchObject([{ accountId: account?.id, signedInAt: NOW }]);
	});

	it("signs in to the account the address has", async () => {
		const { ask, complete, accounts } = setup();
		const account = await accounts.seed(ADDRESS);
		const { challengeId, code } = await ask("sign-in");

		expect(await complete(challengeId, code)).toMatchObject({
			status: "signed-in",
			accountId: account.id,
		});
	});

	it("fails in a browser that holds no challenge id, or another one", async () => {
		const { ask, complete } = setup();
		const { code } = await ask();

		expect(await complete(undefined, code)).toStrictEqual({ status: "failed" });
		expect(await complete("0193a1b2-0000-7000-8000-000000000001", code)).toStrictEqual({
			status: "failed",
		});
	});

	it.each([
		["spaces", (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`],
		["dashes", (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`],
	])("reads a code typed with %s as its digits", async (_, type) => {
		const { ask, complete } = setup();
		const { challengeId, code } = await ask();

		expect(await complete(challengeId, type(code))).toMatchObject({ status: "signed-in" });
	});

	it("fails once the challenge is 15 minutes old", async () => {
		const { ask, complete, clock } = setup();
		const { challengeId, code } = await ask();
		clock.advance(15 * MINUTE_MS);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
	});

	it("uses the challenge up, so neither its code nor its link works again", async () => {
		const { ask, complete, completeByLink } = setup();
		const { challengeId, code, token } = await ask();
		await complete(challengeId, code);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
		expect(await completeByLink(token)).toStrictEqual({ status: "failed" });
	});

	it("fails the code once the link has been used", async () => {
		const { ask, complete, completeByLink } = setup();
		const { challengeId, code, token } = await ask();
		await completeByLink(token);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
	});

	it("still takes the right code after 4 wrong ones", async () => {
		const { ask, complete } = setup();
		const { challengeId, code, wrongCode } = await ask();
		const guesses = await repeat(4, async () => await complete(challengeId, wrongCode));
		expect(guesses).toStrictEqual(Array.from({ length: 4 }, () => ({ status: "failed" })));

		expect(await complete(challengeId, code)).toMatchObject({ status: "signed-in" });
	});

	it("kills the challenge after 5 wrong codes, so even the right code or the link fails", async () => {
		const { ask, complete, completeByLink } = setup();
		const { challengeId, code, wrongCode, token } = await ask();
		await repeat(5, async () => await complete(challengeId, wrongCode));

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
		expect(await completeByLink(token)).toStrictEqual({ status: "failed" });
	});

	it("compares no more than 5 codes, however many arrive at the same time", async () => {
		const { ask, complete } = setup();
		const { challengeId, code, wrongCode } = await ask();

		await Promise.all(
			Array.from({ length: 10 }, async () => await complete(challengeId, wrongCode)),
		);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
	});

	it("starts a session under a fresh id, held only as a hash, ending the browser's earlier one", async () => {
		const { ask, complete, sessions } = setup();
		const first = await ask();
		const earlier = sessionIdOf(await complete(first.challengeId, first.code));
		const second = await ask("sign-in");

		const sessionId = sessionIdOf(await complete(second.challengeId, second.code, earlier));

		const stored = JSON.stringify(sessions.all);
		expect(sessions.all).toHaveLength(1);
		expect(sessionId).not.toBe(earlier);
		expect(stored).not.toContain(sessionId);
	});

	it("logs why each attempt failed, and no address, code or session id", async () => {
		const { ask, complete, logger } = setup();
		const { challengeId, code, wrongCode } = await ask();
		logger.entries.length = 0;

		await complete(undefined, code);
		await repeat(6, async () => await complete(challengeId, wrongCode));

		expect(logger.entries).toStrictEqual([
			...failed("no-challenge"),
			...Array.from({ length: 5 }, () => failed("wrong-code")).flat(),
			...failed("dead"),
		]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain("kode.eus");
		expect(logged).not.toContain(code);
		expect(logged).not.toContain(wrongCode);
	});
});
