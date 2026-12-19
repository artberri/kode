import type { BlocklistImport, BlocklistRepository } from "../../application/blocklist-repository";
import type { BlocklistEntry, BlocklistFeed } from "../../domain/blocklist";

/** Blocklist entries kept in memory, for tests. */
export class InMemoryBlocklistRepository implements BlocklistRepository {
	readonly #entries = new Map<BlocklistFeed, Map<string, BlocklistEntry>>();
	readonly #imports = new Map<BlocklistFeed, BlocklistImport>();

	/** The entries a feed has, in no order. */
	entriesOf(feed: BlocklistFeed): readonly BlocklistEntry[] {
		return [...(this.#entries.get(feed)?.values() ?? [])];
	}

	async values(feed: BlocklistFeed): Promise<ReadonlySet<string>> {
		return await Promise.resolve(new Set(this.#entries.get(feed)?.keys()));
	}

	async replace(
		feed: BlocklistFeed,
		change: { readonly added: readonly BlocklistEntry[]; readonly removed: readonly string[] },
		importedAt: Date,
	): Promise<void> {
		const entries = this.#entries.get(feed) ?? new Map<string, BlocklistEntry>();
		for (const value of change.removed) {
			entries.delete(value);
		}
		for (const entry of change.added) {
			entries.set(entry.value, entry);
		}
		this.#entries.set(feed, entries);
		this.#imports.set(feed, { importedAt, entries: entries.size });
		await Promise.resolve();
	}

	async lastImport(feed: BlocklistFeed): Promise<BlocklistImport | undefined> {
		return await Promise.resolve(this.#imports.get(feed));
	}
}
