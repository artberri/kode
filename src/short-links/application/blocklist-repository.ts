import type { BlocklistEntry, BlocklistFeed } from "../domain/blocklist";

/** What the last import of a feed left. */
export interface BlocklistImport {
	readonly importedAt: Date;
	readonly entries: number;
}

/**
 * The entries of each feed, as the last import left them. Entries have no identity beyond their
 * feed and value, so this is no aggregate repository: the import replaces a feed's entries by a
 * difference, never one at a time.
 */
export abstract class BlocklistRepository {
	/** The `value` of every entry the feed has. */
	abstract values(feed: BlocklistFeed): Promise<ReadonlySet<string>>;
	/**
	 * Adds the entries, removes the ones whose value is listed, and records the import. Safe to run
	 * again after a failure half-way: the next night's difference finishes it.
	 */
	abstract replace(
		feed: BlocklistFeed,
		change: { readonly added: readonly BlocklistEntry[]; readonly removed: readonly string[] },
		importedAt: Date,
	): Promise<void>;
	/** When the feed was last imported and how many entries it has, if it ever was. */
	abstract lastImport(feed: BlocklistFeed): Promise<BlocklistImport | undefined>;
}
