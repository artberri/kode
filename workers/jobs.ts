import type { Container } from "diod";

import { DeleteExpiredChallenges } from "@/accounts/application/delete-expired-challenges";
import { DeleteExpiredSessions } from "@/accounts/application/delete-expired-sessions";
import { DeleteOldEmailRequests } from "@/accounts/application/delete-old-email-requests";
import { DeleteOldShortLinkCreations } from "@/short-links/application/delete-old-short-link-creations";
import { ImportBlocklist } from "@/short-links/application/import-blocklist";

import { jobsContainer } from "./jobs-container";
import { BLOCKLIST_CRON } from "./jobs-crons";
import { reconcileShortLinks } from "./short-link-reconciliation";

// The jobs Worker's entry (docs/decisions/0024-jobs-worker.md): a composition root, like a route in
// src/app/, that builds a container for each run from that run's bindings and runs the jobs.

/** Every job of the daily run, each a command, or commands, that log their own lines. */
const DAILY_JOBS: readonly ((container: Container) => Promise<unknown>)[] = [
	async (container) => await container.get(DeleteExpiredChallenges).execute(),
	async (container) => await container.get(DeleteExpiredSessions).execute(),
	async (container) => await container.get(DeleteOldEmailRequests).execute(),
	async (container) => await container.get(DeleteOldShortLinkCreations).execute(),
	reconcileShortLinks,
];

export default {
	/**
	 * Runs every daily job, each even when another failed, then fails the run if any did, so the
	 * cron's status in the dashboard shows it. Each command has already logged its error. The
	 * blocklist import has its own cron and runs alone on it.
	 */
	async scheduled(controller, env) {
		const container = jobsContainer(env);
		if (controller.cron === BLOCKLIST_CRON) {
			await container.get(ImportBlocklist).execute();
			return;
		}
		const results = await Promise.allSettled(
			DAILY_JOBS.map(async (job) => await job(container)),
		);
		const failed = results.find((result) => result.status === "rejected");
		if (failed !== undefined) {
			throw failed.reason;
		}
	},
} satisfies ExportedHandler<JobsEnv>;
