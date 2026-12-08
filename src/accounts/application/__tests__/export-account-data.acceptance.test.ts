import { describe, expect, it } from "vitest";

import type { EmailAddress } from "../../domain/email-address";
import { TERMS_VERSION } from "../../domain/terms";
import { signInDependencies } from "../../infrastructure/__testing__/dependencies";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	emailAddress,
	sessionIdOf,
} from "../../infrastructure/__testing__/helpers";
import { signInUseCases } from "../../infrastructure/__testing__/use-cases";
import { ExportAccountData } from "../export-account-data";

const NOW = new Date("2026-12-01T10:00:00Z");
const ANE = emailAddress("ane@kode.eus");
const JON = emailAddress("jon@kode.eus");
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Two people with accounts, and a way to sign in again and to export. */
async function twoAccounts() {
	const dependencies = signInDependencies(NOW);
	const useCases = signInUseCases(dependencies);
	const exportData = new ExportAccountData(
		dependencies.accounts,
		dependencies.sessions,
		dependencies.clock,
	);
	const sessionIds: string[] = [];

	/** Completes a sign-up or a sign-in for an address, as a new browser, and keeps its session id. */
	async function complete(
		email: EmailAddress,
		request: typeof useCases.requestSignUp | typeof useCases.requestSignIn,
	) {
		const requested = await request.execute({
			email,
			botToken: PASSING_BOT_TOKEN,
			termsAccepted: true,
		});
		const message = dependencies.sender.sent.at(-1);
		if (message === undefined) {
			throw new Error("No message was sent");
		}
		sessionIds.push(
			sessionIdOf(
				await useCases.completeChallengeByCode.execute({
					challengeId: challengeIdOf(requested),
					code: codeOf(message),
				}),
			),
		);
	}

	await complete(ANE, useCases.requestSignUp);
	await complete(JON, useCases.requestSignUp);
	const accountIdOf = async (email: EmailAddress) => {
		const account = await dependencies.accounts.findByEmail(email);
		if (account === undefined) {
			throw new Error(`${email} has no account`);
		}
		return account.id;
	};
	return {
		...dependencies,
		sessionIds,
		signInAgain: async (email: EmailAddress) => {
			await complete(email, useCases.requestSignIn);
		},
		exportOf: async (email: EmailAddress) => await exportData.execute(await accountIdOf(email)),
	};
}

describe("exportAccountData", () => {
	it("holds the account's address, when it was created, and its live sessions", async () => {
		const { clock, signInAgain, exportOf } = await twoAccounts();
		clock.advance(DAY_MS);
		await signInAgain(ANE);

		expect(await exportOf(ANE)).toStrictEqual({
			account: {
				email: ANE,
				createdAt: NOW,
				termsAcceptedAt: NOW,
				termsVersion: TERMS_VERSION,
			},
			sessions: [
				{
					signedInAt: NOW,
					lastUsedAt: NOW,
					expiresAt: new Date(NOW.getTime() + 14 * DAY_MS),
				},
				{
					signedInAt: new Date(NOW.getTime() + DAY_MS),
					lastUsedAt: new Date(NOW.getTime() + DAY_MS),
					expiresAt: new Date(NOW.getTime() + 15 * DAY_MS),
				},
			],
		});
	});

	it("holds no terms acceptance for an account made before the terms checkbox", async () => {
		const { accounts, exportOf } = await twoAccounts();
		const older = emailAddress("miren@kode.eus");
		await accounts.seed(older, NOW);

		expect((await exportOf(older))?.account).toStrictEqual({
			email: older,
			createdAt: NOW,
			termsAcceptedAt: null,
			termsVersion: null,
		});
	});

	it("holds only that account's data, never another's", async () => {
		const { exportOf } = await twoAccounts();

		const exported = await exportOf(JON);

		expect(exported?.account.email).toBe(JON);
		expect(exported?.sessions).toHaveLength(1);
		expect(JSON.stringify(exported)).not.toContain(ANE);
	});

	it("leaves out the sessions that have expired", async () => {
		const { clock, signInAgain, exportOf } = await twoAccounts();
		clock.advance(13 * DAY_MS);
		await signInAgain(ANE);
		clock.advance(DAY_MS + MINUTE_MS);

		const exported = await exportOf(ANE);

		expect(exported?.sessions.map(({ signedInAt }) => signedInAt)).toEqual([
			new Date(NOW.getTime() + 13 * DAY_MS),
		]);
	});

	it("holds nothing secret: no session id, hash, code or HMAC", async () => {
		const { sessionIds, sessions, challenges, exportOf } = await twoAccounts();

		const text = JSON.stringify(await exportOf(ANE));

		for (const secret of [
			...sessionIds,
			...sessions.all.map(({ idHash }) => idHash),
			...challenges.all.map(({ codeHmac }) => codeHmac),
		]) {
			expect(text).not.toContain(secret);
		}
		expect(text).not.toMatch(/hash|hmac|token|code/iu);
	});

	it("gives nothing for an account that doesn't exist", async () => {
		const dependencies = signInDependencies(NOW);
		const exportData = new ExportAccountData(
			dependencies.accounts,
			dependencies.sessions,
			dependencies.clock,
		);

		expect(await exportData.execute("0193a1b2-0000-7000-8000-000000000001")).toBeUndefined();
	});
});
