import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { BLOCKLIST_FEEDS, type BlocklistFeed } from "../domain/blocklist";
import type { BlocklistFeeds } from "./blocklist-feeds";
import type { BlocklistRepository } from "./blocklist-repository";

/**
 * What the import answers: `imported` when every feed was, `feeds-kept` when some kept their
 * previous entries because they were unavailable or shrank; `count` is how many feeds were kept.
 */
export interface ImportBlocklistResult {
	readonly status: "imported" | "feeds-kept";
	readonly count: number;
}

const EVENT = "short_links.import_blocklist_feed";

/**
 * Downloads every public blocklist and brings the stored entries up to date, writing only what
 * changed. A feed that can't be downloaded or read, or that answers with fewer than half the
 * entries it had, keeps its previous entries: a broken feed must not empty the list. A feed's
 * line holds its name and a count, never an entry; nothing is sent to anyone.
 */
export class ImportBlocklist extends Command<void, ImportBlocklistResult> {
	protected readonly event = "short_links.import_blocklist";
	readonly #feeds: BlocklistFeeds;
	readonly #repository: BlocklistRepository;

	constructor(
		feeds: BlocklistFeeds,
		repository: BlocklistRepository,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#feeds = feeds;
		this.#repository = repository;
	}

	protected async handle(): Promise<ImportBlocklistResult> {
		let kept = 0;
		for (const feed of BLOCKLIST_FEEDS) {
			// oxlint-disable-next-line no-await-in-loop -- one feed at a time keeps the Worker's memory to one list
			if (!(await this.#importFeed(feed))) {
				kept += 1;
			}
		}
		return { status: kept === 0 ? "imported" : "feeds-kept", count: kept };
	}

	/** Whether the feed was imported; false when it kept its previous entries. */
	async #importFeed(feed: BlocklistFeed): Promise<boolean> {
		const download = await this.#feeds.download(feed);
		if (download.status === "unavailable") {
			this.logger.log({ event: EVENT, outcome: "feed-unavailable", reason: feed });
			return false;
		}
		const stored = await this.#repository.values(feed);
		if (stored.size > 0 && download.entries.length < stored.size / 2) {
			this.logger.log({ event: EVENT, outcome: "feed-shrank", reason: feed });
			return false;
		}
		const fresh = new Map(download.entries.map((entry) => [entry.value, entry]));
		const added = [...fresh.values()].filter((entry) => !stored.has(entry.value));
		const removed = [...stored].filter((value) => !fresh.has(value));
		await this.#repository.replace(feed, { added, removed }, this.clock.now());
		const counts = [
			["added", added.length],
			["removed", removed.length],
			["kept", fresh.size - added.length],
		] as const;
		for (const [outcome, count] of counts) {
			this.logger.log({ event: EVENT, outcome, reason: feed, count });
		}
		return true;
	}
}
