import { count } from "drizzle-orm";
import { migrate } from "drizzle-orm/d1/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import appJournal from "../../../../../migrations/meta/_journal.json";
import { FIXTURE_MIGRATIONS, owners } from "../fixture";
import { type LocalD1, startLocalD1 } from "../local-d1";

describe("startLocalD1", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1({ migrationsFolder: FIXTURE_MIGRATIONS });
	});

	afterAll(async () => {
		await local.dispose();
	});

	it("starts a database with the migrations applied, where a row written reads back", async () => {
		await local.db.insert(owners).values({ name: "Itziar" });

		const rows = await local.db.select({ name: owners.name }).from(owners);

		expect(rows).toEqual([{ name: "Itziar" }]);
	});

	it("applies nothing when the migrations run again", async () => {
		const migrationsBefore = await appliedMigrations(local);

		await migrate(local.db, { migrationsFolder: FIXTURE_MIGRATIONS });

		expect(await appliedMigrations(local)).toEqual(migrationsBefore);
		expect(await local.db.select({ rows: count() }).from(owners)).toEqual([{ rows: 1 }]);
	});
});

describe("startLocalD1, twice at once", () => {
	let first: LocalD1;
	let second: LocalD1;

	beforeAll(async () => {
		[first, second] = await Promise.all([
			startLocalD1({ migrationsFolder: FIXTURE_MIGRATIONS }),
			startLocalD1({ migrationsFolder: FIXTURE_MIGRATIONS }),
		]);
	});

	afterAll(async () => {
		await Promise.all([first.dispose(), second.dispose()]);
	});

	it("gives each its own empty database", async () => {
		await first.db.insert(owners).values({ name: "Mikel" });
		await second.db.insert(owners).values([{ name: "Ane" }, { name: "Jon" }]);

		expect(await first.db.select({ name: owners.name }).from(owners)).toEqual([
			{ name: "Mikel" },
		]);
		expect(await second.db.select({ rows: count() }).from(owners)).toEqual([{ rows: 2 }]);
	});
});

describe("startLocalD1 with no folder", () => {
	it("applies the app's migrations, every one in their journal", async () => {
		const local = await startLocalD1();
		try {
			expect(await appliedMigrations(local)).toHaveLength(appJournal.entries.length);
		} finally {
			await local.dispose();
		}
	});
});

/** The hashes Drizzle recorded as applied, oldest first. */
async function appliedMigrations(local: LocalD1): Promise<unknown[]> {
	const result = await local.binding
		.prepare("SELECT hash FROM __drizzle_migrations ORDER BY created_at")
		.all();
	return result.results;
}
