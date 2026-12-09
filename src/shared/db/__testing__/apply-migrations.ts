import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { splitStatements } from "./split-statements";

const APP_MIGRATIONS = fileURLToPath(new URL("../../../../reylo/migrations", import.meta.url));

/**
 * Applies every `.sql` file in a migrations folder (the app's `reylo/migrations` by default) to a
 * fresh D1, in name order, each file in one `batch()`. Nothing is recorded in `d1_migrations`:
 * the database lives only as long as its test suite (docs/decisions/0028-reylo-d1.md).
 */
export async function applyMigrations(
	binding: D1Database,
	folder: string = APP_MIGRATIONS,
): Promise<void> {
	const names = (await readdir(folder)).filter((name) => name.endsWith(".sql")).toSorted();
	const files = await Promise.all(
		names.map(async (name) => await readFile(join(folder, name), "utf8")),
	);
	for (const sql of files) {
		const statements = splitStatements(sql);
		if (statements.length > 0) {
			// oxlint-disable-next-line no-await-in-loop -- a migration builds on the ones before it
			await binding.batch(statements.map((statement) => binding.prepare(statement)));
		}
	}
}
