import type { DestinationChecker } from "../../application/destination-checker";
import type { BlocklistEntry } from "../../domain/blocklist";
import { isListed } from "../../domain/blocklist-matching";

/** A destination checker over a list held in memory, for tests, matching as the D1 one does. */
export class InMemoryDestinationChecker implements DestinationChecker {
	readonly #entries: BlocklistEntry[] = [];
	/** Every list of destinations asked about, one per call. */
	readonly asked: (readonly string[])[] = [];

	/** Lists a domain, and every host under it. */
	listDomain(host: string): void {
		this.#entries.push({ kind: "domain", host, value: host });
	}

	/** Lists a URL: its host's pages whose path starts with its own. */
	listUrl(host: string, path: string): void {
		this.#entries.push({ kind: "url", host, value: `${host}${path}` });
	}

	/** Takes every entry off the list. */
	clear(): void {
		this.#entries.length = 0;
	}

	/** Every entry listed, as the checker's backends receive them. */
	get entries(): readonly BlocklistEntry[] {
		return this.#entries;
	}

	async unsafe(destinations: readonly string[]): Promise<ReadonlySet<string>> {
		this.asked.push(destinations);
		return await Promise.resolve(
			new Set(destinations.filter((destination) => isListed(destination, this.#entries))),
		);
	}
}
