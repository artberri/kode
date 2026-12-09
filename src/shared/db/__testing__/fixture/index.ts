import { fileURLToPath } from "node:url";

// A schema that exists only for the tests of the local D1 helper, so no app table is created before
// the code that uses it: an `owners` table and a `children` table that belongs to it. Its SQL, in
// fixture/migrations, is written by hand, never into reylo/migrations.

/** The fixture schema's migrations, for `startLocalD1({ migrationsFolder })`. */
export const FIXTURE_MIGRATIONS = fileURLToPath(new URL("migrations", import.meta.url));
