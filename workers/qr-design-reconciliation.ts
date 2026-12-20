import type { Container } from "diod";

import { ListExistingAccounts } from "@/accounts/application/list-existing-accounts";
import { DeleteAccountQrDesigns } from "@/qr-code/application/delete-account-qr-designs";
import { ListQrDesignOwners } from "@/qr-code/application/list-qr-design-owners";

/** The use cases the reconciliation composes, one from each slice. */
export interface QrDesignReconciliation {
	readonly listOwners: Pick<ListQrDesignOwners, "execute">;
	readonly listExisting: Pick<ListExistingAccounts, "execute">;
	readonly deleteDesigns: Pick<DeleteAccountQrDesigns, "execute">;
}

/**
 * Deletes the saved QR designs of accounts that no longer exist: what an `account.deleted` handler
 * that failed left behind (docs/decisions/0021-in-process-domain-events.md). Designs are D1 rows
 * only, so no budget is needed; safe to run twice. Each account's deletion logs its own line.
 */
export async function deleteOrphanedQrDesigns({
	listOwners,
	listExisting,
	deleteDesigns,
}: QrDesignReconciliation): Promise<{ readonly deleted: number }> {
	const { accountIds: owners } = await listOwners.execute();
	const { accountIds: existing } = await listExisting.execute(owners);
	const alive = new Set(existing);
	let deleted = 0;
	for (const accountId of owners.filter((owner) => !alive.has(owner))) {
		// oxlint-disable-next-line no-await-in-loop -- one account at a time
		const { count } = await deleteDesigns.execute(accountId);
		deleted += count;
	}
	return { deleted };
}

/** The nightly job: the reconciliation over the run's container. */
export async function reconcileQrDesigns(
	container: Container,
): Promise<{ readonly deleted: number }> {
	return await deleteOrphanedQrDesigns({
		listOwners: container.get(ListQrDesignOwners),
		listExisting: container.get(ListExistingAccounts),
		deleteDesigns: container.get(DeleteAccountQrDesigns),
	});
}
