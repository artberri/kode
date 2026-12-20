import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type Container, ContainerBuilder } from "diod";

import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { EventPublisher } from "@/shared/events";
import { InProcessEventPublisher } from "@/shared/events/infrastructure/in-process-event-publisher";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";
import { registerShortLinks } from "@/short-links/infrastructure/register-short-links";

/**
 * The site's composition root for the report form: a container built for one request, with the
 * short-links slice only, since reporting needs no account.
 */
export function reportContainer(): Container {
	const builder = new ContainerBuilder();
	builder.register(Clock).use(SystemClock);
	builder.register(Logger).use(ConsoleLogger);
	// Deleting a link publishes an event, so the slice needs a publisher; reporting deletes no link,
	// so no event has a handler here.
	builder
		.register(EventPublisher)
		.useFactory((container) => new InProcessEventPublisher({}, container.get(Logger)));
	registerShortLinks(builder, getCloudflareContext().env);
	return builder.build({ autowire: false });
}
