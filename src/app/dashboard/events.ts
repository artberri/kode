import type { ContainerBuilder } from "diod";

import { DeleteAccountQrDesigns } from "@/qr-code/application/delete-account-qr-designs";
import { DeleteLinkQrDesign } from "@/qr-code/application/delete-link-qr-design";
import { EventPublisher } from "@/shared/events";
import { InProcessEventPublisher } from "@/shared/events/infrastructure/in-process-event-publisher";
import { Logger } from "@/shared/observability";
import {
	DeleteAccountShortLinks,
	LINKS_DELETED_PER_RUN,
} from "@/short-links/application/delete-account-short-links";
import { DeleteAccountStats } from "@/stats/application/delete-account-stats";
import { DeleteLinkStats } from "@/stats/application/delete-link-stats";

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
						async ({ accountId }) =>
							await container.get(DeleteAccountStats).execute(accountId),
					],
					// What a deleted link leaves in other slices, by its code. A failed handler leaves a design
					// that the account's deletion removes (docs/decisions/0035-saved-qr-designs.md), and
					// totals that the account's deletion or the nightly reconciliation removes.
					"short-link.deleted": [
						async ({ accountId, code }) =>
							await container.get(DeleteLinkQrDesign).execute({ accountId, code }),
						async ({ shortLinkId }) =>
							await container.get(DeleteLinkStats).execute(shortLinkId),
					],
				},
				container.get(Logger),
			),
	);
}
