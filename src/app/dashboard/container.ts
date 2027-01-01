// oxlint-disable import/max-dependencies -- it registers each slice
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type Container, ContainerBuilder } from "diod";

import { registerAccounts } from "@/accounts/infrastructure/register-accounts";
import { registerQrCode } from "@/qr-code/infrastructure/register-qr-code";
import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";
import { registerShortLinks } from "@/short-links/infrastructure/register-short-links";
import { registerStats } from "@/stats/infrastructure/register-stats";

import { registerEventPublisher } from "./events";

/**
 * The dashboard's composition root: a container built for one request, from that request's
 * bindings, which the request's use cases come from (docs/decisions/0022-command-query-classes-and-diod.md).
 */
export function requestContainer(): Container {
	const builder = new ContainerBuilder();
	builder.register(Clock).use(SystemClock);
	builder.register(Logger).use(ConsoleLogger);
	registerEventPublisher(builder);
	const { env } = getCloudflareContext();
	registerAccounts(builder, env);
	registerShortLinks(builder, env);
	registerQrCode(builder, env);
	registerStats(builder, env);
	return builder.build({ autowire: false });
}
