import type { BlocklistImport, BlocklistRepository } from "../application/blocklist-repository";
import type { BlocklistEntry, BlocklistFeed } from "../domain/blocklist";
import {
	addBlocklistEntries,
	findBlocklistImport,
	findBlocklistValues,
	recordBlocklistImport,
	removeBlocklistEntries,
} from "./queries";

/**
 * How many entries one query writes: about 100 bytes each as JSON, so a query stays far under D1's
 * 2 MB limit on a value, and the first import of 165,000 rows takes about 80 queries.
 */
const ROWS_PER_QUERY = 2000;

/**
 * The blocklist in D1's `blocklist_entries` and `blocklist_imports` tables, through the slice's
 * Reylo queries (docs/decisions/0028-reylo-d1.md). Each query writes a slice of the change from one
 * JSON value, so a night's import takes few subrequests.
 */
export class D1BlocklistRepository implements BlocklistRepository {
	readonly #db: D1Database;

	constructor(database: D1Database) {
		this.#db = database;
	}

	async values(feed: BlocklistFeed): Promise<ReadonlySet<string>> {
		const rows = await findBlocklistValues.run(this.#db, { feed });
		return new Set(rows.map((row) => row.value));
	}

	async replace(
		feed: BlocklistFeed,
		change: { readonly added: readonly BlocklistEntry[]; readonly removed: readonly string[] },
		importedAt: Date,
	): Promise<void> {
		for (const values of slices(change.removed)) {
			// oxlint-disable-next-line no-await-in-loop -- one query at a time, so the Worker's memory stays small
			await removeBlocklistEntries.run(this.#db, { feed, values: JSON.stringify(values) });
		}
		for (const entries of slices(change.added)) {
			// oxlint-disable-next-line no-await-in-loop -- as above
			await addBlocklistEntries.run(this.#db, { feed, entries: JSON.stringify(entries) });
		}
		await recordBlocklistImport.run(this.#db, { feed, imported_at: importedAt.getTime() });
	}

	async lastImport(feed: BlocklistFeed): Promise<BlocklistImport | undefined> {
		const row = await findBlocklistImport.run(this.#db, { feed });
		return row === null
			? undefined
			: { importedAt: new Date(row.imported_at), entries: row.entries };
	}
}

function* slices<T>(items: readonly T[]): Generator<readonly T[]> {
	for (let start = 0; start < items.length; start += ROWS_PER_QUERY) {
		yield items.slice(start, start + ROWS_PER_QUERY);
	}
}
