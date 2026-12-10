import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type Container, ContainerBuilder } from "diod";

import { registerAccounts } from "@/accounts/infrastructure/register-accounts";
import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { EventPublisher } from "@/shared/events";
import { InProcessEventPublisher } from "@/shared/events/infrastructure/in-process-event-publisher";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";
import { registerShortLinks } from "@/short-links/infrastructure/register-short-links";

/**
 * The dashboard's composition root: a container built for one request, from that request's
 * bindings, which the request's use cases come from (docs/decisions/0022-command-query-classes-and-diod.md).
 */
export function requestContainer(): Container {
	const builder = new ContainerBuilder();
	builder.register(Clock).use(SystemClock);
	builder.register(Logger).use(ConsoleLogger);
	// No slice handles an event yet.
	builder
		.register(EventPublisher)
		.useFactory((container) => new InProcessEventPublisher({}, container.get(Logger)));
	const { env } = getCloudflareContext();
	registerAccounts(builder, env);
	registerShortLinks(builder, env);
	return builder.build({ autowire: false });
}
