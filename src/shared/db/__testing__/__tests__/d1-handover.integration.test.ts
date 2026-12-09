import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "../local-d1";
import { splitStatements } from "../split-statements";

// scripts/d1-handover.sql records the init migration as applied on a D1 that Drizzle migrated, so
// Wrangler applies nothing to it, and drops Drizzle's history (docs/decisions/0028-reylo-d1.md).

const HANDOVER = fileURLToPath(new URL("../../../../../scripts/d1-handover.sql", import.meta.url));
const MIGRATIONS = fileURLToPath(new URL("../../../../../reylo/migrations", import.meta.url));

/** When drizzle-kit generated each of the five migrations, from its journal. */
const DRIZZLE_HISTORY = [1796325520606, 1796376484152, 1796379804267, 1796660898529, 1796772026399];

/** Runs the handover as `wrangler d1 execute --file` does: its statements, in order. */
async function runHandover(binding: D1Database): Promise<void> {
	const statements = splitStatements(await readFile(HANDOVER, "utf8"));
	await binding.batch(statements.map((statement) => binding.prepare(statement)));
}

/** Gives the database Drizzle's history table, with one entry per `created_at`. */
async function recordDrizzleHistory(binding: D1Database, history: number[]): Promise<void> {
	await binding.batch([
		binding.prepare(
			"create table __drizzle_migrations (id integer primary key, hash text not null, created_at numeric)",
		),
		...history.map((createdAt, index) =>
			binding
				.prepare("insert into __drizzle_migrations (hash, created_at) values (?, ?)")
				.bind(`hash-${String(index)}`, createdAt),
		),
	]);
}

async function tableNames(binding: D1Database): Promise<string[]> {
	const result = await binding
		.prepare("select name from sqlite_master where type = 'table' order by name")
		.all<{ name: string }>();
	return result.results.map(({ name }) => name);
}

async function appliedMigrations(binding: D1Database): Promise<string[]> {
	const result = await binding
		.prepare("select name from d1_migrations order by id")
		.all<{ name: string }>();
	return result.results.map(({ name }) => name);
}

describe("the D1 handover", () => {
	let local: LocalD1;
	let initMigration: string;

	beforeEach(async () => {
		local = await startLocalD1();
		const [first] = (await readdir(MIGRATIONS)).toSorted();
		initMigration = first ?? "";
	});

	afterEach(async () => {
		await local.dispose();
	});

	it("records init on a database with the five Drizzle migrations, keeps its rows and drops Drizzle's history", async () => {
		await recordDrizzleHistory(local.binding, DRIZZLE_HISTORY);
		await local.binding
			.prepare(
				"insert into email_requests (id, address_hmac, requested_at, created_at, updated_at) values ('r1', 'h', 1, 1, 1)",
			)
			.run();

		await runHandover(local.binding);

		expect(await appliedMigrations(local.binding)).toEqual([initMigration]);
		expect(await tableNames(local.binding)).not.toContain("__drizzle_migrations");
		const rows = await local.binding.prepare("select id from email_requests").all();
		expect(rows.results).toEqual([{ id: "r1" }]);
	});

	it("changes nothing when it runs a second time", async () => {
		await recordDrizzleHistory(local.binding, DRIZZLE_HISTORY);
		await runHandover(local.binding);
		const tablesBefore = await tableNames(local.binding);

		await runHandover(local.binding);

		expect(await appliedMigrations(local.binding)).toEqual([initMigration]);
		expect(await tableNames(local.binding)).toEqual(tablesBefore);
	});

	it("leaves a database with no Drizzle history with only an empty d1_migrations", async () => {
		const tablesBefore = await tableNames(local.binding);

		await runHandover(local.binding);

		expect(await appliedMigrations(local.binding)).toEqual([]);
		expect(await tableNames(local.binding)).toEqual(
			[...tablesBefore, "d1_migrations", "sqlite_sequence"].toSorted(),
		);
	});

	it("records nothing on a database whose Drizzle history isn't the five known migrations", async () => {
		await recordDrizzleHistory(local.binding, DRIZZLE_HISTORY.slice(0, 4));

		await runHandover(local.binding);

		expect(await appliedMigrations(local.binding)).toEqual([]);
		expect(await tableNames(local.binding)).not.toContain("__drizzle_migrations");
	});
});
