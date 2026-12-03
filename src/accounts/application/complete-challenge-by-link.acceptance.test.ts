import { describe, expect, it } from "vitest";

import {
	APP_ORIGIN,
	emailAddress,
	onlyMessage,
	sessionIdOf,
	signInDependencies,
	tokenOf,
} from "../infrastructure/testing";
import { completeChallengeByLink } from "./complete-challenge-by-link";
import { requestSignIn } from "./request-sign-in";
import { requestSignUp } from "./request-sign-up";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const OTHER_ADDRESS = emailAddress("jon@kode.eus");
const MINUTE_MS = 60 * 1000;

function setup() {
	const dependencies = signInDependencies(NOW);
	/** Asks by email and gives back the token in the link it sent. */
	const ask = async (kind: "sign-up" | "sign-in", email: string = ADDRESS) => {
		const request = kind === "sign-up" ? requestSignUp : requestSignIn;
		dependencies.sender.sent.length = 0;
		await request({ email, appOrigin: APP_ORIGIN }, dependencies);
		return tokenOf(onlyMessage(dependencies.sender));
	};
	const complete = async (token: string, currentSessionId?: string) =>
		await completeChallengeByLink({ token, currentSessionId }, dependencies);
	return { ...dependencies, ask, complete };
}

describe("completeChallengeByLink", () => {
	it("creates the account on sign-up and starts a session for it", async () => {
		const { ask, complete, accounts, sessions } = setup();

		const result = await complete(await ask("sign-up"));

		const account = await accounts.findByEmail(ADDRESS);
		const sessionId = sessionIdOf(result);
		expect(sessionId).toMatch(/^[\w-]{43}$/u);
		expect(result).toStrictEqual({ status: "signed-in", sessionId, accountId: account?.id });
		expect(sessions.all).toMatchObject([
			{ accountId: account?.id, signedInAt: NOW, lastUsedAt: NOW },
		]);
	});

	it("signs in to the account the address has, from any browser", async () => {
		const { ask, complete, accounts } = setup();
		const account = await accounts.seed(ADDRESS);

		const result = await complete(await ask("sign-in"));

		expect(result).toMatchObject({ status: "signed-in", accountId: account.id });
	});

	it("signs in to the account an address got after it asked to sign up", async () => {
		const { ask, complete, accounts } = setup();
		const token = await ask("sign-up");
		const account = await accounts.seed(ADDRESS);

		const result = await complete(token);

		expect(result).toMatchObject({ status: "signed-in", accountId: account.id });
	});

	it("fails a sign-in once the address's account has been deleted", async () => {
		const { ask, complete, accounts } = setup();
		const account = await accounts.seed(ADDRESS);
		const token = await ask("sign-in");
		accounts.delete(account.id);

		expect(await complete(token)).toStrictEqual({ status: "failed" });
	});

	it("fails one of two sign-ups for one address that finish at the same instant, and asking again works", async () => {
		const { ask, complete, accounts } = setup();
		const token = await ask("sign-up");
		accounts.beforeNextSave(async () => await accounts.seed(ADDRESS));

		expect(await complete(token)).toStrictEqual({ status: "failed" });

		const account = await accounts.findByEmail(ADDRESS);
		expect(await complete(await ask("sign-up"))).toMatchObject({
			status: "signed-in",
			accountId: account?.id,
		});
	});

	it("fails once the challenge is 15 minutes old", async () => {
		const { ask, complete, clock } = setup();
		const token = await ask("sign-up");
		clock.advance(15 * MINUTE_MS);

		expect(await complete(token)).toStrictEqual({ status: "failed" });
	});

	it("works a moment before the challenge expires", async () => {
		const { ask, complete, clock } = setup();
		const token = await ask("sign-up");
		clock.advance(15 * MINUTE_MS - 1);

		expect(await complete(token)).toMatchObject({ status: "signed-in" });
	});

	it("uses the challenge up, so its link works only once", async () => {
		const { ask, complete, challenges } = setup();
		const token = await ask("sign-up");
		await complete(token);

		expect(await complete(token)).toStrictEqual({ status: "failed" });
		expect(challenges.all).toStrictEqual([]);
	});

	it("fails a token no challenge has", async () => {
		const { complete } = setup();

		expect(await complete("not-a-token")).toStrictEqual({ status: "failed" });
	});

	it("starts each session under a fresh id, which the store holds only as a hash", async () => {
		const { ask, complete, sessions } = setup();
		const first = sessionIdOf(await complete(await ask("sign-up")));

		const second = sessionIdOf(await complete(await ask("sign-in")));

		const stored = JSON.stringify(sessions.all);
		expect(second).not.toBe(first);
		expect(stored).not.toContain(first);
		expect(stored).not.toContain(second);
	});

	it("ends the browser's earlier session first, whichever account it belonged to", async () => {
		const { ask, complete, sessions, accounts } = setup();
		await accounts.seed(OTHER_ADDRESS);
		const theirs = sessionIdOf(await complete(await ask("sign-in", OTHER_ADDRESS)));
		const elsewhere = sessionIdOf(await complete(await ask("sign-in", OTHER_ADDRESS)));

		const result = await complete(await ask("sign-up"), theirs);

		expect(sessions.all.map((session) => session.accountId)).toStrictEqual([
			(await accounts.findByEmail(OTHER_ADDRESS))?.id,
			(await accounts.findByEmail(ADDRESS))?.id,
		]);
		expect([elsewhere, sessionIdOf(result)]).not.toContain(theirs);
	});

	it("logs why it failed, and no address, token or session id", async () => {
		const { ask, complete, logger, clock } = setup();
		const token = await ask("sign-up");
		const sessionId = sessionIdOf(await complete(token));
		const expiring = await ask("sign-in");
		clock.advance(15 * MINUTE_MS);
		logger.entries.length = 0;

		await complete(token);
		await complete(expiring);

		const logged = JSON.stringify(logger.entries);
		expect(logger.entries).toStrictEqual([
			{ event: "accounts.complete_challenge", outcome: "failed", reason: "no-challenge" },
			{ event: "accounts.complete_challenge_by_link", outcome: "failed", durationMs: 0 },
			{ event: "accounts.complete_challenge", outcome: "failed", reason: "expired" },
			{ event: "accounts.complete_challenge_by_link", outcome: "failed", durationMs: 0 },
		]);
		expect(logged).not.toContain("kode.eus");
		expect(logged).not.toContain(token);
		expect(logged).not.toContain(sessionId);
	});
});
