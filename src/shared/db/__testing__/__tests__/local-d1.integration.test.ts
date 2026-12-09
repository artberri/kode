import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FIXTURE_MIGRATIONS } from "../fixture";
import { type LocalD1, startLocalD1 } from "../local-d1";

/** Inserts an owner for each name, in one batch. */
async function insertOwners(database: D1Database, ...names: string[]): Promise<void> {
	await database.batch(
		names.map((name, index) =>
			database
				.prepare(
					"insert into owners (id, name, created_at, updated_at) values (?, ?, 0, 0)",
				)
				.bind(`${name}-${String(index)}`, name),
		),
	);
}

/** The owners' names, in the order they were inserted. */
async function ownerNames(database: D1Database): Promise<string[]> {
	const { results } = await database
		.prepare("select name from owners order by rowid")
		.all<{ name: string }>();
	return results.map(({ name }) => name);
}

describe("startLocalD1", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1({ migrationsFolder: FIXTURE_MIGRATIONS });
	});

	afterAll(async () => {
		await local.dispose();
	});

	it("starts a database with the migrations applied, where a row written reads back", async () => {
		await insertOwners(local.binding, "Itziar");

		expect(await ownerNames(local.binding)).toEqual(["Itziar"]);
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
		await insertOwners(first.binding, "Mikel");
		await insertOwners(second.binding, "Ane", "Jon");

		expect(await ownerNames(first.binding)).toEqual(["Mikel"]);
		expect(await ownerNames(second.binding)).toEqual(["Ane", "Jon"]);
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
