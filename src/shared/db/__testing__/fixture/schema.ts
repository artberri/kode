import { sqliteTable, text } from "drizzle-orm/sqlite-core";

import { belongsTo, primaryId, timestamps } from "../../schema/columns";

// A schema that exists only for the tests of the shared columns and the local D1 helper, so no app
// table is created before the code that uses it. Its migrations are generated into
// fixture/migrations with `drizzle-kit generate --config src/shared/db/__testing__/fixture/drizzle.config.ts`,
// never into migrations/.

export const owners = sqliteTable("owners", {
	id: primaryId(),
	name: text("name").notNull(),
	...timestamps(),
});

export const children = sqliteTable("children", {
	id: primaryId(),
	ownerId: belongsTo("owner_id", () => owners.id),
	...timestamps(),
});
