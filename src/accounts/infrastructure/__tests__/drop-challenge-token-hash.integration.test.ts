import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { migrate } from "drizzle-orm/d1/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import appJournal from "../../../../migrations/meta/_journal.json";
import { signInDependencies } from "../__testing__/dependencies";

const APP_MIGRATIONS = fileURLToPath(new URL("../../../../migrations", import.meta.url));
/** The last migration whose `email_challenges` still has the sign-in link's token column. */
const BEFORE_DROP = "0001_accounts_expiry_indexes";
/** The migration that drops it. Later ones add the terms, which a challenge this old lacks. */
const DROP = "0002_drop_challenge_token_hash";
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

describe("dropping the link's token from email challenges", () => {
	let local: LocalD1;
	let earlier: string;
	let withDrop: string;

	beforeAll(async () => {
		earlier = await migrationsUpTo(BEFORE_DROP);
		withDrop = await migrationsUpTo(DROP);
		local = await startLocalD1({ migrationsFolder: earlier });
	});

	afterAll(async () => {
		await local.dispose();
		await rm(earlier, { recursive: true, force: true });
		await rm(withDrop, { recursive: true, force: true });
	});

	it("keeps a challenge saved before it, with its code, and drops only the token", async () => {
		const { hasher } = signInDependencies(NOW);
		// A sign-up challenge in flight, written as the code before this change wrote it.
		await local.binding
			.prepare(
				`INSERT INTO email_challenges
					(id, purpose, account_id, email, token_hash, code_hmac, guesses, expires_at, created_at, updated_at)
					VALUES (?, 'sign-up', NULL, 'ane@kode.eus', ?, ?, 0, ?, ?, ?)`,
			)
			.bind(
				CHALLENGE_ID,
				"a".repeat(64),
				await hasher.hmacCode(CODE),
				NOW.getTime() + 15 * 60 * 1000,
				NOW.getTime(),
				NOW.getTime(),
			)
			.run();

		await migrate(local.db, { migrationsFolder: withDrop });

		const row = await local.binding
			.prepare("SELECT * FROM email_challenges WHERE id = ?")
			.bind(CHALLENGE_ID)
			.first();
		expect(row).toMatchObject({
			purpose: "sign-up",
			email: "ane@kode.eus",
			code_hmac: await hasher.hmacCode(CODE),
			guesses: 0,
		});
		expect(row).not.toHaveProperty("token_hash");
	});
});
