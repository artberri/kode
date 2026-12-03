import { getTableColumns, type SQL, sql } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";

/**
 * The `set` of an `onConflictDoUpdate` that writes the whole incoming row (`excluded`) over the
 * stored one, except the columns named: a repository's `save` is an upsert of the whole aggregate
 * (docs/decisions/0020-immutable-aggregates-and-repositories.md), so a column it gains later is
 * saved without touching the repository. Keep `id` and `createdAt` out of every table's set.
 */
export function excludedColumnsExcept<Table extends SQLiteTable>(
	table: Table,
	kept: readonly (keyof Table["_"]["columns"] & string)[],
): Record<string, SQL> {
	return Object.fromEntries(
		Object.entries(getTableColumns(table))
			.filter(([key]) => !kept.some((keptKey) => keptKey === key))
			.map(([key, column]) => [key, sql.raw(`"excluded"."${column.name}"`)]),
	);
}
