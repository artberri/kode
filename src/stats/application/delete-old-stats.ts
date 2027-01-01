import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { retentionLimit } from "../domain/hit-totals";
import type { HitTotalsRepository } from "./hit-totals-repository";

/** What the clean-up answers. */
export interface DeleteOldStatsResult {
	readonly status: "deleted";
}

/** Deletes the totals of buckets older than 25 months: the daily job's half for the totals. */
export class DeleteOldStats extends Command<void, DeleteOldStatsResult> {
	protected readonly event = "stats.delete_old_stats";
	readonly #totals: HitTotalsRepository;

	constructor(totals: HitTotalsRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#totals = totals;
	}

	protected async handle(): Promise<DeleteOldStatsResult> {
		await this.#totals.deleteOlderThan(retentionLimit(this.clock.now().getTime()));
		return { status: "deleted" };
	}
}
