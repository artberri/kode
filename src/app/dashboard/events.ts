import type { ContainerBuilder } from "diod";

import { DeleteAccountQrDesigns } from "@/qr-code/application/delete-account-qr-designs";
import { EventPublisher } from "@/shared/events";
import { InProcessEventPublisher } from "@/shared/events/infrastructure/in-process-event-publisher";
import { Logger } from "@/shared/observability";
import {
	DeleteAccountShortLinks,
	LINKS_DELETED_PER_RUN,
} from "@/short-links/application/delete-account-short-links";

/**
 * Registers the dashboard's event publisher, mapping each event to the use cases of other slices
 * that handle it, built from the same request's container
 * (docs/decisions/0021-in-process-domain-events.md). The only place that knows both sides.
 */
export function registerEventPublisher(builder: ContainerBuilder): void {
	builder.register(EventPublisher).useFactory(
		(container) =>
			new InProcessEventPublisher(
				{
					// What a deleted account leaves in other slices; the nightly reconciliation in the jobs
					// Worker deletes what a failed or partial run leaves.
					"account.deleted": [
						async ({ accountId }) =>
							await container
								.get(DeleteAccountShortLinks)
								.execute({ accountId, limit: LINKS_DELETED_PER_RUN }),
						async ({ accountId }) =>
							await container.get(DeleteAccountQrDesigns).execute(accountId),
					],
				},
				container.get(Logger),
			),
	);
}
