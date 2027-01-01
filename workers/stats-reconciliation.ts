import type { Container } from "diod";

import {
	DeleteOrphanedStats,
	type DeleteOrphanedStatsResult,
} from "@/stats/application/delete-orphaned-stats";

/**
 * A night's budget: 20 batches of 100 links with totals, so 2,000 links and 20 reads of the owners
 * at most, far under the invocation's limits. Further links wait for the next night.
 */
export const STATS_RECONCILIATION = { batchSize: 100, batches: 20 } as const;

/** The nightly job: deletes the totals of links that no longer exist, within the night's budget. */
export async function reconcileStats(container: Container): Promise<DeleteOrphanedStatsResult> {
	return await container.get(DeleteOrphanedStats).execute(STATS_RECONCILIATION);
}
