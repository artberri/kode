import type { BlocklistEntry, BlocklistFeed } from "../domain/blocklist";

/** What downloading a feed answers: its entries, or `unavailable` when it failed or can't be read. */
export type BlocklistDownload =
	| { readonly status: "downloaded"; readonly entries: readonly BlocklistEntry[] }
	| { readonly status: "unavailable" };

/** Where the public lists come from. It only downloads: nothing about KODE or its links is sent. */
export abstract class BlocklistFeeds {
	/** Downloads and reads one feed; never throws for a feed that is down or has changed its format. */
	abstract download(feed: BlocklistFeed): Promise<BlocklistDownload>;
}
