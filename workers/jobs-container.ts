import { type Container, ContainerBuilder } from "diod";

import { registerAccountsJobs } from "@/accounts/infrastructure/register-accounts";
import { registerQrCodeJobs } from "@/qr-code/infrastructure/register-qr-code";
import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";
import { registerShortLinksJobs } from "@/short-links/infrastructure/register-short-links";
import { registerStatsJobs } from "@/stats/infrastructure/register-stats";

/**
 * The jobs Worker's container for one run, from that run's bindings: what every slice shares, and
 * each slice's jobs (docs/decisions/0024-jobs-worker.md).
 */
export function jobsContainer(env: JobsEnv): Container {
	const builder = new ContainerBuilder();
	builder.register(Clock).use(SystemClock);
	builder.register(Logger).use(ConsoleLogger);
	registerAccountsJobs(builder, env);
	registerShortLinksJobs(builder, env);
	registerQrCodeJobs(builder, env);
	registerStatsJobs(builder, env);
	return builder.build({ autowire: false });
}
