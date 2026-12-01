import { drizzle } from "drizzle-orm/d1";
import { migrate } from "drizzle-orm/d1/migrator";
import { getPlatformProxy } from "wrangler";

// Applies the pending migrations in migrations/ to the local D1 that `bun run dev` and
// `bun run preview` read in .wrangler/state (docs/decisions/0011-drizzle-d1.md), and records them
// in Drizzle's own table, so a second run applies nothing. The remote D1 is migrated by the deploy
// job with `drizzle-kit migrate`; never use Wrangler's `d1 migrations` commands on either.

const { env, dispose } = await getPlatformProxy<CloudflareEnv>({ configPath: "wrangler.jsonc" });
try {
	await migrate(drizzle(env.DB), { migrationsFolder: "migrations" });
} finally {
	await dispose();
}
