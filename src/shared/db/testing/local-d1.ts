import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/d1";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { migrate } from "drizzle-orm/d1/migrator";
import { getPlatformProxy } from "wrangler";

/** A local D1 for one test suite. */
export type LocalD1 = {
	/** Drizzle on the database. */
	db: DrizzleD1Database;
	/** The raw D1 binding, for what Drizzle doesn't cover. */
	binding: D1Database;
	/** Stops the local runtime; the database goes with it. */
	dispose: () => Promise<void>;
};

const APP_MIGRATIONS = fileURLToPath(new URL("../../../../migrations", import.meta.url));

/**
 * Starts a local D1 on workerd, in memory only, and applies a migrations folder (the app's by
 * default) the way `bun run db:migrate` does (docs/decisions/0011-drizzle-d1.md). Each call gets
 * its own empty database, so suites never see each other's rows. Call `dispose` when the suite ends.
 */
export async function startLocalD1(options: { migrationsFolder?: string } = {}): Promise<LocalD1> {
	const proxy = await getPlatformProxy<CloudflareEnv>({
		configPath: fileURLToPath(new URL("../../../../wrangler.jsonc", import.meta.url)),
		persist: false,
	});
	try {
		const db = drizzle(proxy.env.DB);
		await migrate(db, { migrationsFolder: options.migrationsFolder ?? APP_MIGRATIONS });
		return { db, binding: proxy.env.DB, dispose: proxy.dispose };
	} catch (error) {
		await proxy.dispose();
		throw error;
	}
}
