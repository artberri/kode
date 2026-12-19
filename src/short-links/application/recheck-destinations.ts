import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { BLOCKLIST_FEEDS } from "../domain/blocklist";
import { destinationWithCampaign } from "../domain/campaign";
import type { ShortLink } from "../domain/short-link";
import type { BlocklistRepository } from "./blocklist-repository";
import type { DestinationChecker } from "./destination-checker";
import type { RedirectDirectory } from "./redirect-directory";
import { saveWithRedirectEntry } from "./save-with-redirect-entry";
import type { ShortLinkRepository } from "./short-link-repository";

/**
 * How old the latest import can be and still count as tonight's: the re-check runs minutes after
 * the import, so a list last imported longer ago means every feed failed tonight.
 */
export const BLOCKLIST_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface RecheckDestinationsInput {
	/** The most links one run checks. */
	readonly limit: number;
	/** How many destinations go to the checker at once. */
	readonly batchSize: number;
}

/**
 * What the re-check answers: `rechecked` with how many links it `count`ed and how many of them it
 * `blocked`, or `no-blocklist` when no import has left a list for tonight, so nothing was checked.
 */
export type RecheckDestinationsResult =
	| { readonly status: "rechecked"; readonly count: number; readonly blocked: number }
	| { readonly status: "no-blocklist" };

const EVENT = "short_links.recheck_destinations";

/**
 * Checks again, against the blocklist the nightly import just brought up to date, the links not
 * checked since the latest import, never-checked ones first and then the oldest check first, and
 * blocks the listed ones: their redirect entry says `blocked`, and only an edit to a clean
 * destination unblocks them. A clean link only has its check date recorded. A link whose entry
 * can't be written stays as it was and the run fails; the next night finds it due again. The
 * lines hold counts, never an address or a code.
 */
export class RecheckDestinations extends Command<
	RecheckDestinationsInput,
	RecheckDestinationsResult
> {
	protected readonly event = EVENT;
	readonly #links: ShortLinkRepository;
	readonly #directory: RedirectDirectory;
	readonly #checker: DestinationChecker;
	readonly #blocklist: BlocklistRepository;

	constructor(
		links: ShortLinkRepository,
		directory: RedirectDirectory,
		checker: DestinationChecker,
		blocklist: BlocklistRepository,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#links = links;
		this.#directory = directory;
		this.#checker = checker;
		this.#blocklist = blocklist;
	}

	protected async handle({
		limit,
		batchSize,
	}: RecheckDestinationsInput): Promise<RecheckDestinationsResult> {
		const importedAt = await this.#latestImport();
		if (
			importedAt === undefined ||
			this.clock.now().getTime() - importedAt.getTime() > BLOCKLIST_MAX_AGE_MS
		) {
			return { status: "no-blocklist" };
		}
		const due = await this.#links.findDueForCheck(importedAt, limit);
		let blocked = 0;
		for (let start = 0; start < due.length; start += batchSize) {
			// oxlint-disable-next-line no-await-in-loop -- one batch at a time keeps the Worker's memory and queries small
			blocked += await this.#recheck(due.slice(start, start + batchSize));
		}
		this.logger.log({ event: EVENT, outcome: "blocked", count: blocked });
		return { status: "rechecked", count: due.length, blocked };
	}

	/** When the list was last brought up to date by any feed. */
	async #latestImport(): Promise<Date | undefined> {
		const imports = await Promise.all(
			BLOCKLIST_FEEDS.map(async (feed) => await this.#blocklist.lastImport(feed)),
		);
		const times = imports.flatMap((feedImport) =>
			feedImport === undefined ? [] : [feedImport.importedAt.getTime()],
		);
		return times.length === 0 ? undefined : new Date(Math.max(...times));
	}

	/** Blocks the listed links of the batch and records the check of the others; how many it blocked. */
	async #recheck(batch: readonly ShortLink[]): Promise<number> {
		const addresses = batch.map((link) =>
			destinationWithCampaign(link.destination, link.campaign),
		);
		const unsafe = await this.#checker.unsafe(addresses);
		const now = this.clock.now();
		const listed = batch.filter((_, index) => unsafe.has(addresses[index] ?? ""));
		for (const link of listed) {
			// oxlint-disable-next-line no-await-in-loop -- as above
			await saveWithRedirectEntry(
				{ links: this.#links, directory: this.#directory },
				link,
				link.block(now),
			);
		}
		const blockedIds = new Set(listed.map(({ id }) => id));
		await this.#links.markChecked(
			batch.filter(({ id }) => !blockedIds.has(id)).map(({ id }) => id),
			now,
		);
		return listed.length;
	}
}
