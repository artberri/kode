import type { BlocklistDownload, BlocklistFeeds } from "../../application/blocklist-feeds";
import { BLOCKLIST_FEEDS, type BlocklistEntry, type BlocklistFeed } from "../../domain/blocklist";

/** A domain entry, as a feed's parser would read it. */
export function domainEntry(host: string): BlocklistEntry {
	return { kind: "domain", host, value: host };
}

/** A URL entry on `host` with a path. */
export function urlEntry(host: string, path: string): BlocklistEntry {
	return { kind: "url", host, value: `${host}${path}` };
}

/** Feeds that answer what a test sets; a feed it doesn't set is unavailable. */
export class FakeBlocklistFeeds implements BlocklistFeeds {
	readonly #answers = new Map<BlocklistFeed, BlocklistDownload>();

	/** Every feed answers `entries` for its own, and the ones not named in `own` answer nothing. */
	static serving(
		own: Partial<Record<BlocklistFeed, readonly BlocklistEntry[]>>,
	): FakeBlocklistFeeds {
		const feeds = new FakeBlocklistFeeds();
		for (const feed of BLOCKLIST_FEEDS) {
			const entries = own[feed];
			feeds.#answers.set(
				feed,
				entries === undefined
					? { status: "unavailable" }
					: { status: "downloaded", entries },
			);
		}
		return feeds;
	}

	async download(feed: BlocklistFeed): Promise<BlocklistDownload> {
		return await Promise.resolve(this.#answers.get(feed) ?? { status: "unavailable" });
	}
}
