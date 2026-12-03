import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";

import { owners } from "../__testing__/fixture";
import { excludedColumnsExcept } from "../excluded-columns";

describe("excludedColumnsExcept", () => {
	it("sets every column but the ones kept", () => {
		const set = excludedColumnsExcept(owners, ["id", "createdAt"]);

		expect(Object.keys(set).toSorted()).toEqual(["name", "updatedAt"]);
	});

	it("sets each column from the incoming row, by its name in the database", () => {
		const set = excludedColumnsExcept(owners, ["id", "createdAt"]);
		const dialect = new SQLiteSyncDialect();

		expect(Object.values(set).map((value) => dialect.sqlToQuery(value).sql)).toEqual([
			'"excluded"."name"',
			'"excluded"."updated_at"',
		]);
	});
});
