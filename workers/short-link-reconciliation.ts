import type { Container } from "diod";

import { ListExistingAccounts } from "@/accounts/application/list-existing-accounts";
import {
	DeleteAccountShortLinks,
	LINKS_DELETED_PER_RUN,
} from "@/short-links/application/delete-account-short-links";
import { ListShortLinkOwners } from "@/short-links/application/list-short-link-owners";

/** The use cases the reconciliation composes, one from each slice. */
export interface ShortLinkReconciliation {
	readonly listOwners: Pick<ListShortLinkOwners, "execute">;
	readonly listExisting: Pick<ListExistingAccounts, "execute">;
	readonly deleteLinks: Pick<DeleteAccountShortLinks, "execute">;
}

/**
 * Deletes the short links of accounts that no longer exist: what an `account.deleted` handler that
 * failed, or that left links past its run's limit, left behind
 * (docs/decisions/0021-in-process-domain-events.md). At most `budget` links a run in all, across
 * accounts, since each takes one of the invocation's 1,000 KV operations; a later night deletes the
 * rest. Each account's deletion logs its own line.
 */
export async function deleteOrphanedShortLinks(
	{ listOwners, listExisting, deleteLinks }: ShortLinkReconciliation,
	budget: number = LINKS_DELETED_PER_RUN,
): Promise<{ readonly deleted: number }> {
	const { accountIds: owners } = await listOwners.execute();
	const { accountIds: existing } = await listExisting.execute(owners);
	const alive = new Set(existing);
	let deleted = 0;
	for (const accountId of owners.filter((owner) => !alive.has(owner))) {
		if (deleted >= budget) {
			break;
		}
		// oxlint-disable-next-line no-await-in-loop -- one account at a time, within the run's budget
		const { count } = await deleteLinks.execute({ accountId, limit: budget - deleted });
		deleted += count;
	}
	return { deleted };
}

/** The nightly job: the reconciliation over the run's container, within the default budget. */
export async function reconcileShortLinks(
	container: Container,
): Promise<{ readonly deleted: number }> {
	return await deleteOrphanedShortLinks({
		listOwners: container.get(ListShortLinkOwners),
		listExisting: container.get(ListExistingAccounts),
		deleteLinks: container.get(DeleteAccountShortLinks),
	});
}
