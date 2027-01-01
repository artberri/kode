import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { HitTotalsRepository } from "./hit-totals-repository";

/** What deleting a link's totals answers. */
export interface DeleteLinkStatsResult {
	readonly status: "deleted";
}

/**
 * Deletes the totals of a short link that is gone: what `short-link.deleted` runs. Safe to run
 * twice: the second finds nothing.
 */
export class DeleteLinkStats extends Command<string, DeleteLinkStatsResult> {
	protected readonly event = "stats.delete_link_stats";
	readonly #totals: HitTotalsRepository;

	constructor(totals: HitTotalsRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#totals = totals;
	}

	protected async handle(shortLinkId: string): Promise<DeleteLinkStatsResult> {
		await this.#totals.deleteByShortLinks([shortLinkId]);
		return { status: "deleted" };
	}
}
