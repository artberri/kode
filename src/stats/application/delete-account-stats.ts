import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { HitTotalsRepository } from "./hit-totals-repository";

/** What deleting an account's totals answers. */
export interface DeleteAccountStatsResult {
	readonly status: "deleted";
}

/**
 * Deletes the totals of every link of an account that is gone: what `account.deleted` runs. Safe
 * to run twice: the second finds nothing.
 */
export class DeleteAccountStats extends Command<string, DeleteAccountStatsResult> {
	protected readonly event = "stats.delete_account_stats";
	readonly #totals: HitTotalsRepository;

	constructor(totals: HitTotalsRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#totals = totals;
	}

	protected async handle(accountId: string): Promise<DeleteAccountStatsResult> {
		await this.#totals.deleteByAccount(accountId);
		return { status: "deleted" };
	}
}
