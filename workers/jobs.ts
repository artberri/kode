import type { Container } from "diod";
import { ContainerBuilder } from "diod";

import { DeleteExpiredChallenges } from "@/accounts/application/delete-expired-challenges";
import { DeleteExpiredSessions } from "@/accounts/application/delete-expired-sessions";
import { DeleteOldEmailRequests } from "@/accounts/application/delete-old-email-requests";
import { registerAccountsJobs } from "@/accounts/infrastructure/register-accounts";
import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";

// The jobs Worker's entry (docs/decisions/0024-jobs-worker.md): a composition root, like a route in
// src/app/, that builds a container for each run from that run's bindings and runs the jobs.

/** Every job of the daily run, each a command that logs its own line. */
const DAILY_JOBS: readonly ((container: Container) => Promise<unknown>)[] = [
	async (container) => await container.get(DeleteExpiredChallenges).execute(),
	async (container) => await container.get(DeleteExpiredSessions).execute(),
	async (container) => await container.get(DeleteOldEmailRequests).execute(),
];

function buildContainer(env: JobsEnv) {
	const builder = new ContainerBuilder();
	builder.register(Clock).use(SystemClock);
	builder.register(Logger).use(ConsoleLogger);
	registerAccountsJobs(builder, env);
	return builder.build({ autowire: false });
}

export default {
	/**
	 * Runs every daily job, each even when another failed, then fails the run if any did, so the
	 * cron's status in the dashboard shows it. Each command has already logged its error.
	 */
	async scheduled(_controller, env) {
		const container = buildContainer(env);
		const results = await Promise.allSettled(
			DAILY_JOBS.map(async (job) => await job(container)),
		);
		const failed = results.find((result) => result.status === "rejected");
		if (failed !== undefined) {
			throw failed.reason;
		}
	},
} satisfies ExportedHandler<JobsEnv>;
