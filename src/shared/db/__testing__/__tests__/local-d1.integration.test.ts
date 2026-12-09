import { count } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
	it("applies the app's migrations in reylo/migrations, and records none of them", async () => {
		const local = await startLocalD1();
		try {
			const result = await local.binding
				.prepare("select name from sqlite_master where type = 'table' order by name")
				.all<{ name: string }>();
			const tables = result.results.map(({ name }) => name);

			expect(tables).toEqual(
				expect.arrayContaining([
					"accounts",
					"email_challenges",
					"email_requests",
					"sessions",
				]),
			);
			expect(tables).not.toContain("d1_migrations");
		} finally {
			await local.dispose();
		}
	});
});
