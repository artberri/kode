import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { splitStatements } from "../__testing__/split-statements";

// The conventions every table in reylo/schema.sql keeps (docs/decisions/0028-reylo-d1.md): a
// UUIDv7 `id`, `created_at` and `updated_at`, and a foreign key that deletes with its owner.

const SCHEMA = readFileSync(
	fileURLToPath(new URL("../../../../reylo/schema.sql", import.meta.url)),
	"utf8",
);

type Table = { name: string; definitions: string[] };

/** Each `create table` in the schema, with its column and constraint definitions. */
function tablesOf(sql: string): Table[] {
	return splitStatements(sql).flatMap((statement) => {
		const match = /^create\s+table\s+(\w+)\s*\(([\s\S]*)\)$/iu.exec(statement);
		if (match?.[1] === undefined || match[2] === undefined) {
			return [];
		}
		return [{ name: match[1], definitions: splitTopLevel(match[2]) }];
	});
}

/** Splits a table's body at the commas outside parentheses. */
function splitTopLevel(body: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let current = "";
	for (const char of body) {
		if (char === "," && depth === 0) {
			parts.push(current.trim());
			current = "";
			continue;
		}
		if (char === "(") {
			depth += 1;
		} else if (char === ")") {
			depth -= 1;
		}
		current += char;
	}
	parts.push(current.trim());
	return parts;
}

const tables = tablesOf(SCHEMA);

describe("reylo/schema.sql", () => {
	it("defines tables", () => {
		expect(tables.length).toBeGreaterThan(0);
	});

	it.each(tables)("gives $name an id, created_at and updated_at", ({ definitions }) => {
		const columns = definitions.map((definition) => definition.split(/\s+/u)[0]);

		expect(columns).toEqual(expect.arrayContaining(["id", "created_at", "updated_at"]));
	});

	it.each(tables)("deletes the rows of $name with their owner", ({ definitions }) => {
		const references = definitions.filter((definition) => /\breferences\b/iu.test(definition));

		for (const reference of references) {
			expect(reference).toMatch(/\bon\s+delete\s+cascade\b/iu);
		}
	});
});
