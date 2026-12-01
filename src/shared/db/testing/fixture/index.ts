import { fileURLToPath } from "node:url";

export { children, owners } from "./schema";

/** The fixture schema's migrations, for `startLocalD1({ migrationsFolder })`. */
export const FIXTURE_MIGRATIONS = fileURLToPath(new URL("migrations", import.meta.url));
