import { describe, expect, it } from "vitest";

import { splitStatements } from "../split-statements";

describe("splitStatements", () => {
	it("splits a file into its statements, multi-line ones whole", () => {
		const sql =
			"create table a (\n\tid text primary key not null\n);\ncreate index a_id on a (id);\n";

		expect(splitStatements(sql)).toEqual([
			"create table a (\n\tid text primary key not null\n)",
			"create index a_id on a (id)",
		]);
	});

	it("drops comments, and keeps a last statement with no semicolon", () => {
		const sql =
			"-- a comment; not a statement\ncreate table a (id text);--> breakpoint\n/* block; */ drop table b";

		expect(splitStatements(sql)).toEqual(["create table a (id text)", "drop table b"]);
	});

	it("keeps a semicolon or dashes inside a quoted string or name", () => {
		const sql = "insert into a values ('x; -- y', \"b;c\", `d;e`);";

		expect(splitStatements(sql)).toEqual(["insert into a values ('x; -- y', \"b;c\", `d;e`)"]);
	});

	it("gives nothing for a file of comments only", () => {
		expect(splitStatements("-- nothing here\n")).toEqual([]);
	});
});
