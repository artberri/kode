import { integer, text } from "drizzle-orm/sqlite-core";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import { uuidv7 } from "../uuidv7";

// The columns every table shares (docs/decisions/0011-drizzle-d1.md). Names are snake_case in the
// database and camelCase in TypeScript; tables are plural.

/** The primary key: a UUIDv7 as text, generated here when the insert gives none. */
export function primaryId() {
	return text("id")
		.primaryKey()
		.$defaultFn(() => uuidv7());
}

/**
 * `created_at`, set on insert, and `updated_at`, set on insert and on every update: Unix
 * milliseconds in an INTEGER column, read as `Date`. Spread into a table's columns.
 */
export function timestamps() {
	return {
		createdAt: integer("created_at", { mode: "timestamp_ms" })
			.notNull()
			.$defaultFn(() => new Date()),
		updatedAt: integer("updated_at", { mode: "timestamp_ms" })
			.notNull()
			.$defaultFn(() => new Date())
			.$onUpdateFn(() => new Date()),
	};
}

/**
 * A foreign key to the row that owns this one: deleting the owner deletes what it owns
 * (`ON DELETE CASCADE`), and D1 refuses a row whose owner doesn't exist.
 */
export function belongsTo(name: string, owner: () => AnySQLiteColumn) {
	return text(name).notNull().references(owner, { onDelete: "cascade" });
}
