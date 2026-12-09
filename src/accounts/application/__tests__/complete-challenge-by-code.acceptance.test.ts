import { describe, expect, it } from "vitest";

import { TERMS_VERSION } from "../../domain/terms";
import { signInDependencies } from "../../infrastructure/__testing__/dependencies";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	emailAddress,
	onlyMessage,
	sessionIdOf,
} from "../../infrastructure/__testing__/helpers";
import { signInUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const MINUTE_MS = 60 * 1000;
const IP = "203.0.113.7";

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
	const useCases = signInUseCases(dependencies);
	/** Asks by email, as the browser that holds the challenge id would, and gives back what it got. */
	const ask = async (kind: "sign-up" | "sign-in" = "sign-up") => {
		const request = kind === "sign-up" ? useCases.requestSignUp : useCases.requestSignIn;
		dependencies.sender.sent.length = 0;
		const result = await request.execute({
			email: ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			termsAccepted: true,
		});
		const message = onlyMessage(dependencies.sender);
		const code = codeOf(message);
		return {
			challengeId: challengeIdOf(result),
			code,
			wrongCode: code === "000000" ? "000001" : "000000",
		};
	};
	const complete = async (
		challengeId: string | undefined,
		code: string,
		currentSessionId?: string,
		ip: string = IP,
	) =>
		await useCases.completeChallengeByCode.execute({
			challengeId,
			code,
			currentSessionId,
			ip,
		});
	return { ...dependencies, ask, complete };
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

	it("records on the new account when it accepted the terms, and which version", async () => {
		const { ask, complete, accounts, clock } = setup();
		const { challengeId, code } = await ask();
		clock.advance(MINUTE_MS);

		await complete(challengeId, code);

		expect(await accounts.findByEmail(ADDRESS)).toMatchObject({
			termsAcceptedAt: new Date(NOW.getTime() + MINUTE_MS),
			termsVersion: TERMS_VERSION,
		});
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

	it("uses the challenge up, so its code doesn't work again", async () => {
		const { ask, complete } = setup();
		const { challengeId, code } = await ask();
		await complete(challengeId, code);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
	});

	it("still takes the right code after 4 wrong ones", async () => {
		const { ask, complete } = setup();
		const { challengeId, code, wrongCode } = await ask();
		const guesses = await repeat(4, async () => await complete(challengeId, wrongCode));
		expect(guesses).toStrictEqual(Array.from({ length: 4 }, () => ({ status: "failed" })));

		expect(await complete(challengeId, code)).toMatchObject({ status: "signed-in" });
	});

	it("kills the challenge after 5 wrong codes, so even the right code fails", async () => {
		const { ask, complete } = setup();
		const { challengeId, code, wrongCode } = await ask();
		await repeat(5, async () => await complete(challengeId, wrongCode));

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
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

describe("completeChallengeByCode, per IP", () => {
	it("refuses the 21st code in a minute from one IP before checking it, and allows one a minute later", async () => {
		const { ask, complete, challenges, clock } = setup();
		const { challengeId, code } = await ask();
		// Codes typed for no challenge, as someone trying codes against other browsers' would.
		await repeat(20, async () => await complete(undefined, code));
		clock.advance(MINUTE_MS - 1000);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "rate-limited" });
		expect((await challenges.findById(challengeId))?.guesses).toBe(0);

		clock.advance(1000);
		expect((await complete(challengeId, code)).status).toBe("signed-in");
	});

	it("counts the IPv6 addresses of one /64 together", async () => {
		const { ask, complete } = setup();
		const { challengeId, code } = await ask();
		await repeat(20, async () => await complete(undefined, code, undefined, "2001:db8:1:2::1"));

		expect(await complete(challengeId, code, undefined, "2001:db8:1:2::abcd")).toStrictEqual({
			status: "rate-limited",
		});
		expect((await complete(challengeId, code, undefined, "2001:db8:1:3::1")).status).toBe(
			"signed-in",
		);
	});

	it("logs why it refused, and not the IP", async () => {
		const { ask, complete, logger } = setup();
		const { challengeId, code } = await ask();
		await repeat(20, async () => await complete(undefined, code));
		logger.entries.length = 0;

		await complete(challengeId, code);

		expect(logger.entries).toStrictEqual([
			{
				event: "accounts.check_rate_limit",
				outcome: "refused",
				reason: "rate-limit-guesses",
			},
			{
				event: "accounts.complete_challenge_by_code",
				outcome: "rate-limited",
				durationMs: 0,
			},
		]);
		expect(JSON.stringify(logger.entries)).not.toContain(IP);
	});
});
