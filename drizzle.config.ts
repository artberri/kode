import process from "node:process";

import { defineConfig } from "drizzle-kit";

// drizzle-kit generates migrations/ from the schema (`bun run db:generate`), and the deploy job
// applies them to the remote D1 with `drizzle-kit migrate` through Cloudflare's HTTP API
// (docs/decisions/0011-drizzle-d1.md). The local D1 is migrated by scripts/db-migrate.mts instead.
// The credentials are read only by the remote apply, so generating needs none.
export default defineConfig({
	dialect: "sqlite",
	driver: "d1-http",
	schema: "./src/shared/db/schema/index.ts",
	out: "./migrations",
	dbCredentials: {
		accountId: process.env["CLOUDFLARE_ACCOUNT_ID"] ?? "",
		databaseId: process.env["CLOUDFLARE_D1_DATABASE_ID"] ?? "",
		token: process.env["CLOUDFLARE_API_TOKEN"] ?? "",
	},
});
