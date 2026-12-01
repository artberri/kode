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

let pendingInstant: Date | undefined;

/**
 * The instant of the insert or update being built. Drizzle calls each column's default on its own,
 * in one synchronous pass, so a fresh `new Date()` each could put a new row's `updated_at` a
 * millisecond after its `created_at`. They share one instant, forgotten on the next microtask.
 */
function writeInstant(): Date {
	if (pendingInstant === undefined) {
		pendingInstant = new Date();
		queueMicrotask(() => {
			pendingInstant = undefined;
		});
	}
	return new Date(pendingInstant);
}

/**
 * `created_at`, set on insert, and `updated_at`, set on insert and on every update: Unix
 * milliseconds in an INTEGER column, read as `Date`. Spread into a table's columns.
 */
export function timestamps() {
	return {
		createdAt: integer("created_at", { mode: "timestamp_ms" })
			.notNull()
			.$defaultFn(writeInstant),
		updatedAt: integer("updated_at", { mode: "timestamp_ms" })
			.notNull()
			.$defaultFn(writeInstant)
			.$onUpdateFn(writeInstant),
	};
}

/**
 * A foreign key to the row that owns this one: deleting the owner deletes what it owns
 * (`ON DELETE CASCADE`), and D1 refuses a row whose owner doesn't exist.
 */
export function belongsTo(name: string, owner: () => AnySQLiteColumn) {
	return text(name).notNull().references(owner, { onDelete: "cascade" });
}
