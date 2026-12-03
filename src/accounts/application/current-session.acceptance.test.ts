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
import { currentSession } from "./current-session";
import { requestSignUp } from "./request-sign-up";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A browser signed up at `NOW`, holding its session id. */
async function signedIn() {
	const dependencies = signInDependencies(NOW);
	await requestSignUp({ email: ADDRESS, appOrigin: APP_ORIGIN }, dependencies);
	const token = tokenOf(onlyMessage(dependencies.sender));
	const sessionId = sessionIdOf(await completeChallengeByLink({ token }, dependencies));
	dependencies.logger.entries.length = 0;
	const account = await dependencies.accounts.findByEmail(ADDRESS);
	const read = async (id: string = sessionId) => await currentSession(id, dependencies);
	/** Moves the clock on and reads the session then. */
	const readAfter = async (ms: number) => {
		dependencies.clock.advance(ms);
		return await read();
	};
	return { ...dependencies, accountId: account?.id, read, readAfter };
}

describe("currentSession", () => {
	it("gives the account's id and address, and when the session signed in", async () => {
		const { read, accountId } = await signedIn();

		expect(await read()).toStrictEqual({ accountId, email: ADDRESS, signedInAt: NOW });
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
		accounts.delete(accountId);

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
