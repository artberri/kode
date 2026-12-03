import { defineConfig } from "drizzle-kit";

// Generates the fixture schema's migrations, which only the tests apply:
// node_modules/.bin/drizzle-kit generate --config src/shared/db/testing/fixture/drizzle.config.ts
export default defineConfig({
	dialect: "sqlite",
	schema: "./src/shared/db/testing/fixture/schema.ts",
	out: "./src/shared/db/testing/fixture/migrations",
});
