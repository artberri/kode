import type { DestinationChecker } from "../application/destination-checker";
import type { BlocklistEntry } from "../domain/blocklist";
import { hostsToLookUp, isListed } from "../domain/blocklist-matching";
import { findBlocklistEntriesByHost } from "./queries";

/**
 * The blocklist in D1's `blocklist_entries` table, through the slice's Reylo queries
 * (docs/decisions/0028-reylo-d1.md). One query reads the entries on every host the destinations
 * belong to, passed as a JSON array, and the matching rules of the domain compare them.
 */
export class D1DestinationChecker implements DestinationChecker {
	readonly #db: D1Database;

	constructor(database: D1Database) {
		this.#db = database;
	}

	async unsafe(destinations: readonly string[]): Promise<ReadonlySet<string>> {
		const hosts = new Set(
			destinations.flatMap((destination) => {
				const url = URL.parse(destination);
				return url === null ? [] : hostsToLookUp(url.hostname);
			}),
		);
		if (hosts.size === 0) {
			return new Set();
		}
		const rows = await findBlocklistEntriesByHost.run(this.#db, {
			hosts: JSON.stringify([...hosts]),
		});
		const entries: BlocklistEntry[] = rows.map((row) => ({
			kind: row.kind === "url" ? "url" : "domain",
			host: row.host,
			value: row.value,
		}));
		return new Set(destinations.filter((destination) => isListed(destination, entries)));
	}
}
