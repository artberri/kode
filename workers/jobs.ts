// oxlint-disable import/max-dependencies -- it imports each job
import type { Container } from "diod";

import { DeleteExpiredChallenges } from "@/accounts/application/delete-expired-challenges";
import { DeleteExpiredSessions } from "@/accounts/application/delete-expired-sessions";
import { DeleteOldEmailRequests } from "@/accounts/application/delete-old-email-requests";
import { DeleteOldShortLinkCreations } from "@/short-links/application/delete-old-short-link-creations";
import { ImportBlocklist } from "@/short-links/application/import-blocklist";
import { RecheckDestinations } from "@/short-links/application/recheck-destinations";
import { DeleteOldStats } from "@/stats/application/delete-old-stats";
import { PrepareDailySalts } from "@/stats/application/prepare-daily-salts";
import { RollUpHits } from "@/stats/application/roll-up-hits";

import { jobsContainer } from "./jobs-container";
import { BLOCKLIST_CRON, STATS_CRON } from "./jobs-crons";
import { reconcileQrDesigns } from "./qr-design-reconciliation";
import { reconcileShortLinks } from "./short-link-reconciliation";
import { reconcileStats } from "./stats-reconciliation";

// The jobs Worker's entry (docs/decisions/0024-jobs-worker.md): a composition root, like a route in
// src/app/, that builds a container for each run from that run's bindings and runs the jobs.

/** The most links a night's re-check looks at, and how many destinations go to the checker at once. */
const RECHECK = { limit: 5000, batchSize: 500 } as const;

/** Every job of the daily run, each a command, or commands, that log their own lines. */
const DAILY_JOBS: readonly ((container: Container) => Promise<unknown>)[] = [
	async (container) => await container.get(DeleteExpiredChallenges).execute(),
	async (container) => await container.get(DeleteExpiredSessions).execute(),
	async (container) => await container.get(DeleteOldEmailRequests).execute(),
	async (container) => await container.get(DeleteOldShortLinkCreations).execute(),
	async (container) => await container.get(PrepareDailySalts).execute(),
	async (container) => await container.get(DeleteOldStats).execute(),
	reconcileShortLinks,
	reconcileQrDesigns,
	reconcileStats,
];

/** Throws the first error of the settled jobs, if any, so the cron's status shows the run failed. */
function throwFirstFailure(results: readonly PromiseSettledResult<unknown>[]): void {
	const failed = results.find((result) => result.status === "rejected");
	if (failed !== undefined) {
		throw failed.reason;
	}
}

export default {
	/**
	 * Runs every daily job, each even when another failed, then fails the run if any did, so the
	 * cron's status in the dashboard shows it. Each command has already logged its error. The
	 * blocklist import has its own cron and runs on it with the re-check of the links it leaves due,
	 * which still runs when the import failed: it does nothing then, and says so.
	 */
	async scheduled(controller, env) {
		const container = jobsContainer(env);
		if (controller.cron === BLOCKLIST_CRON) {
			// One after the other: the re-check reads what the import has just written.
			const imported = await Promise.allSettled([container.get(ImportBlocklist).execute()]);
			const rechecked = await Promise.allSettled([
				container.get(RecheckDestinations).execute(RECHECK),
			]);
			throwFirstFailure([...imported, ...rechecked]);
			return;
		}
		if (controller.cron === STATS_CRON) {
			throwFirstFailure(await Promise.allSettled([container.get(RollUpHits).execute()]));
			return;
		}
		throwFirstFailure(
			await Promise.allSettled(DAILY_JOBS.map(async (job) => await job(container))),
		);
	},
} satisfies ExportedHandler<JobsEnv>;
