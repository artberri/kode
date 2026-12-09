import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { migrate } from "drizzle-orm/d1/migrator";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import appJournal from "../../../../migrations/meta/_journal.json";
import { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import { signInDependencies } from "../__testing__/dependencies";
import { d1Repositories } from "../__testing__/repository-backends";

const APP_MIGRATIONS = fileURLToPath(new URL("../../../../migrations", import.meta.url));
/** The last migration before every account had to record the terms it accepted. */
const BEFORE_TERMS = "0003_email_requests";
const NOW = new Date("2026-12-01T10:00:00Z");
const CHALLENGE_ID = "0193a1b2-0000-7000-8000-000000000001";
const CODE = "482913";

/** A copy of the app's migrations up to `tag`, as the remote D1 had them before this change. */
async function migrationsUpTo(tag: string): Promise<string> {
	const folder = await mkdtemp(`${tmpdir()}/kode-migrations-`);
	await cp(APP_MIGRATIONS, folder, { recursive: true });
	const last = appJournal.entries.findIndex((entry) => entry.tag === tag);
	const journal = { ...appJournal, entries: appJournal.entries.slice(0, last + 1) };
	await writeFile(`${folder}/meta/_journal.json`, JSON.stringify(journal));
	return folder;
}

describe("requiring the terms on every account", () => {
	let local: LocalD1;
	let earlier: string;

	beforeEach(async () => {
		earlier = await migrationsUpTo(BEFORE_TERMS);
		local = await startLocalD1({ migrationsFolder: earlier });
	});

	afterEach(async () => {
		await local.dispose();
		await rm(earlier, { recursive: true, force: true });
	});

	it("fails a sign-up code sent before it, which accepted no terms, and makes no account", async () => {
		const { accounts, sessions, challenges } = d1Repositories(local.binding);
		const { hasher, guessLimiter, clock, logger } = signInDependencies(NOW);
		await local.binding
			.prepare(
				`INSERT INTO email_challenges
					(id, purpose, account_id, email, code_hmac, guesses, expires_at, created_at, updated_at)
					VALUES (?, 'sign-up', NULL, 'ane@kode.eus', ?, 0, ?, ?, ?)`,
			)
			.bind(
				CHALLENGE_ID,
				await hasher.hmacCode(CODE),
				NOW.getTime() + 15 * 60 * 1000,
				NOW.getTime(),
				NOW.getTime(),
			)
			.run();

		await migrate(local.db, { migrationsFolder: APP_MIGRATIONS });

		const complete = new CompleteChallengeByCode(
			challenges,
			accounts,
			sessions,
			hasher,
			guessLimiter,
			clock,
			logger,
		);
		expect(await complete.execute({ challengeId: CHALLENGE_ID, code: CODE })).toStrictEqual({
			status: "failed",
		});
		expect(logger.entries).toContainEqual({
			event: "accounts.complete_challenge",
			outcome: "failed",
			reason: "no-terms",
		});
		expect(await local.binding.prepare("SELECT id FROM accounts").all()).toMatchObject({
			results: [],
		});
	});

	it("stops, keeping the account, when an account already exists", async () => {
		await local.binding
			.prepare(
				`INSERT INTO accounts (id, email, created_at, updated_at)
					VALUES (?, 'ane@kode.eus', ?, ?)`,
			)
			.bind(CHALLENGE_ID, NOW.getTime(), NOW.getTime())
			.run();

		await expect(migrate(local.db, { migrationsFolder: APP_MIGRATIONS })).rejects.toThrow(
			/NOT NULL constraint failed: __new_accounts.terms_accepted_at/u,
		);

		expect(await local.binding.prepare("SELECT id, email FROM accounts").all()).toMatchObject({
			results: [{ id: CHALLENGE_ID, email: "ane@kode.eus" }],
		});
	});
});
