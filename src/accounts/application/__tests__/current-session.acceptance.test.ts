import { describe, expect, it } from "vitest";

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
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A browser signed up at `NOW`, holding its session id. */
async function signedIn() {
	const dependencies = signInDependencies(NOW);
	const useCases = signInUseCases(dependencies);
	const requested = await useCases.requestSignUp.execute({
		email: ADDRESS,
		botToken: PASSING_BOT_TOKEN,
		termsAccepted: true,
	});
	const sessionId = sessionIdOf(
		await useCases.completeChallengeByCode.execute({
			challengeId: challengeIdOf(requested),
			code: codeOf(onlyMessage(dependencies.sender)),
		}),
	);
	dependencies.logger.entries.length = 0;
	const account = await dependencies.accounts.findByEmail(ADDRESS);
	const read = async (id: string = sessionId) => await useCases.currentSession.execute(id);
	/** Moves the clock on and reads the session then. */
	const readAfter = async (ms: number) => {
		dependencies.clock.advance(ms);
		return await read();
	};
	return { ...dependencies, accountId: account?.id, read, readAfter };
}

describe("currentSession", () => {
	it("gives the account's id, address and creation, and when the session signed in", async () => {
		const { read, accountId } = await signedIn();

		expect(await read()).toStrictEqual({
			accountId,
			email: ADDRESS,
			accountCreatedAt: NOW,
			signedInAt: NOW,
		});
	});

	it("gives no account for a session id it doesn't know", async () => {
		const { read } = await signedIn();

		expect(await read("not-a-session")).toBeUndefined();
	});

	it("still works 13 days after the session's last use", async () => {
		const { readAfter, accountId } = await signedIn();

		expect(await readAfter(13 * DAY_MS)).toMatchObject({ accountId });
	});

	it("gives no account 14 days after the session's last use", async () => {
		const { readAfter } = await signedIn();

		expect(await readAfter(14 * DAY_MS)).toBeUndefined();
	});

	it("lasts 14 days from each use, renewing at most once a day", async () => {
		const { readAfter, sessions } = await signedIn();
		await readAfter(DAY_MS - 1);
		const notRenewed = sessions.all[0]?.lastUsedAt;
		await readAfter(1);
		const renewed = sessions.all[0]?.lastUsedAt;

		expect([notRenewed, renewed]).toStrictEqual([NOW, new Date(NOW.getTime() + DAY_MS)]);
		expect(await readAfter(14 * DAY_MS - 1)).toBeDefined();
	});

	it("works 89 days after sign-in when used every 13 days, and never past 90", async () => {
		const { readAfter } = await signedIn();
		const uses = await Array.from({ length: 6 }).reduce<Promise<unknown[]>>(
			async (done) => [...(await done), await readAfter(13 * DAY_MS)],
			Promise.resolve([]),
		);

		expect(uses.every((use) => use !== undefined)).toBe(true);
		expect(await readAfter(11 * DAY_MS)).toBeDefined();
		expect(await readAfter(2 * DAY_MS)).toBeUndefined();
	});

	it("gives no account once the account is gone", async () => {
		const { read, accounts, accountId = "" } = await signedIn();
		await accounts.delete(accountId);

		expect(await read()).toBeUndefined();
	});

	it("logs a session it finds expired, and nothing for a valid one", async () => {
		const { readAfter, logger } = await signedIn();
		await readAfter(13 * DAY_MS);
		await readAfter(HOUR_MS);

		await readAfter(14 * DAY_MS);

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.current_session", outcome: "expired" },
		]);
	});
});
