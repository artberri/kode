import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { HitTotalsRepository } from "./hit-totals-repository";
import type { LinkOwners } from "./link-owners";

export interface DeleteOrphanedStatsInput {
	/** How many links with totals one batch checks. */
	readonly batchSize: number;
	/** How many batches a run checks at most: the run's budget. */
	readonly batches: number;
}

export interface DeleteOrphanedStatsResult {
	readonly status: "checked";
	/** The links checked. */
	readonly checked: number;
	/** The links that no longer exist, whose totals it deleted. */
	readonly deleted: number;
}

/**
 * Deletes the totals of links that no longer exist: what a failed `short-link.deleted` or
 * `account.deleted` handler left. It checks the links with totals in batches, in order, within a
 * budget per run, and remembers the last it checked, so the next night goes on from there and
 * starts again after the last link. It never reads a whole table.
 */
export class DeleteOrphanedStats extends Command<
	DeleteOrphanedStatsInput,
	DeleteOrphanedStatsResult
> {
	protected readonly event = "stats.delete_orphaned_stats";
	readonly #totals: HitTotalsRepository;
	readonly #owners: LinkOwners;

	constructor(totals: HitTotalsRepository, owners: LinkOwners, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#totals = totals;
		this.#owners = owners;
	}

	protected async handle({
		batchSize,
		batches,
	}: DeleteOrphanedStatsInput): Promise<DeleteOrphanedStatsResult> {
		let after: string | undefined = await this.#totals.lastCheckedLinkId();
		let checked = 0;
		let deleted = 0;
		for (let batch = 0; batch < batches; batch += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one batch at a time, within the budget
			const ids = await this.#totals.shortLinkIdsAfter(after, batchSize);
			if (ids.length === 0) {
				// The end of the links: the next run starts again from the first.
				after = undefined;
				break;
			}
			// oxlint-disable-next-line no-await-in-loop -- the batch's answer decides its deletion
			const existing = await this.#owners.ownersOf(ids);
			const gone = ids.filter((id) => !existing.has(id));
			// oxlint-disable-next-line no-await-in-loop -- one batch at a time
			await this.#totals.deleteByShortLinks(gone);
			checked += ids.length;
			deleted += gone.length;
			after = ids.at(-1);
		}
		await this.#totals.saveLastCheckedLinkId(after);
		return { status: "checked", checked, deleted };
	}
}
