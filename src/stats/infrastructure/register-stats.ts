import type { ContainerBuilder } from "diod";

import { Clock } from "@/shared/building-blocks";
import { Logger } from "@/shared/observability";

import { DailySaltStore } from "../application/daily-salt-store";
import { DeleteAccountStats } from "../application/delete-account-stats";
import { DeleteLinkStats } from "../application/delete-link-stats";
import { DeleteOldStats } from "../application/delete-old-stats";
import { DeleteOrphanedStats } from "../application/delete-orphaned-stats";
import { HitTotalsRepository } from "../application/hit-totals-repository";
import { HitTotalsSource } from "../application/hit-totals-source";
import { LinkOwners } from "../application/link-owners";
import { PrepareDailySalts } from "../application/prepare-daily-salts";
import { RollUpHits } from "../application/roll-up-hits";
import {
	type AnalyticsSql,
	AnalyticsEngineHitTotalsSource,
} from "./analytics-engine-hit-totals-source";
import { D1HitTotalsRepository } from "./d1-hit-totals-repository";
import { KvDailySaltStore } from "./kv-daily-salt-store";

/**
 * The bindings the stats slice's jobs need: the KV namespace that holds the daily salts, the
 * database that holds the totals, and the Analytics SQL binding that reads the hits.
 */
export type StatsJobsBindings = Pick<CloudflareEnv, "LINKS" | "DB"> & {
	/** Missing until launch day, when its binding joins `wrangler.jobs.jsonc`; the roll-up then fails. */
	readonly ANALYTICS_SQL?: AnalyticsSql | undefined;
};

/**
 * Adds what the jobs Worker needs of the stats slice to a container built for one run
 * (docs/decisions/0024-jobs-worker.md): the nightly making of the daily salts and the roll-up of hits into totals. The composition root
 * registers `LinkOwners`, which the short-links slice answers.
 */
export function registerStatsJobs(builder: ContainerBuilder, env: StatsJobsBindings): void {
	builder.register(DailySaltStore).useFactory(() => new KvDailySaltStore(env.LINKS));
	builder.registerAndUse(PrepareDailySalts).withDependencies([DailySaltStore, Clock, Logger]);
	builder.register(HitTotalsSource).useFactory(() => {
		if (env.ANALYTICS_SQL === undefined) {
			throw new Error("The Analytics SQL binding is not set up: see docs/LAUNCH.md.");
		}
		return new AnalyticsEngineHitTotalsSource(env.ANALYTICS_SQL);
	});
	builder
		.registerAndUse(RollUpHits)
		.withDependencies([HitTotalsSource, HitTotalsRepository, LinkOwners, Clock, Logger]);
	builder.registerAndUse(DeleteOldStats).withDependencies([HitTotalsRepository, Clock, Logger]);
	builder
		.registerAndUse(DeleteOrphanedStats)
		.withDependencies([HitTotalsRepository, LinkOwners, Clock, Logger]);
	registerStatsDeletion(builder, env);
}

/**
 * Adds what the dashboard needs of the stats slice: the deletion of a link's or an account's
 * totals, which the event publisher runs. `registerStatsJobs` includes the repository they use, so
 * a container takes one of the two.
 */
export function registerStats(builder: ContainerBuilder, env: Pick<CloudflareEnv, "DB">): void {
	registerStatsDeletion(builder, env);
}

function registerStatsDeletion(builder: ContainerBuilder, env: Pick<CloudflareEnv, "DB">): void {
	builder
		.register(HitTotalsRepository)
		.useFactory((container) => new D1HitTotalsRepository(env.DB, container.get(Clock)));
	builder.registerAndUse(DeleteLinkStats).withDependencies([HitTotalsRepository, Clock, Logger]);
	builder
		.registerAndUse(DeleteAccountStats)
		.withDependencies([HitTotalsRepository, Clock, Logger]);
}
