import type { ContainerBuilder } from "diod";

import { Clock } from "@/shared/building-blocks";
import { Logger } from "@/shared/observability";

import { DailySaltStore } from "../application/daily-salt-store";
import { PrepareDailySalts } from "../application/prepare-daily-salts";
import { KvDailySaltStore } from "./kv-daily-salt-store";

/** The binding the stats slice's jobs need: the KV namespace that holds the daily salts. */
export type StatsJobsBindings = Pick<CloudflareEnv, "LINKS">;

/**
 * Adds what the jobs Worker needs of the stats slice to a container built for one run
 * (docs/decisions/0024-jobs-worker.md): the nightly making of the daily salts.
 */
export function registerStatsJobs(builder: ContainerBuilder, env: StatsJobsBindings): void {
	builder.register(DailySaltStore).useFactory(() => new KvDailySaltStore(env.LINKS));
	builder.registerAndUse(PrepareDailySalts).withDependencies([DailySaltStore, Clock, Logger]);
}
