import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { RedirectDirectory } from "./redirect-directory";
import type { ShortLinkRepository } from "./short-link-repository";

/**
 * How many links one run deletes: a Worker invocation can make at most 1,000 KV operations, and
 * each link takes one. What a run leaves, the nightly reconciliation deletes.
 */
export const LINKS_DELETED_PER_RUN = 500;

export interface DeleteAccountShortLinksInput {
	/** The account that was deleted, or that no longer exists. */
	readonly accountId: string;
	/** The most links to delete in this run. */
	readonly limit: number;
}

/** How many links it deleted, and whether the account has any left: `more-left` then. */
export interface DeleteAccountShortLinksResult {
	readonly status: "deleted" | "more-left";
	readonly count: number;
}

/**
 * Deletes the short links of an account that is gone, with their redirect entries, up to `limit`
 * of them: what `account.deleted` and the nightly reconciliation run. Each link loses its entry
 * first, then its row, as deleting one by hand does; when an entry can't be removed, the run fails
 * there and the next run carries on, so running it twice is harmless. The codes stay taken.
 */
export class DeleteAccountShortLinks extends Command<
	DeleteAccountShortLinksInput,
	DeleteAccountShortLinksResult
> {
	protected readonly event = "short_links.delete_account_short_links";
	readonly #links: ShortLinkRepository;
	readonly #directory: RedirectDirectory;

	constructor(
		links: ShortLinkRepository,
		directory: RedirectDirectory,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#links = links;
		this.#directory = directory;
	}

	protected async handle({
		accountId,
		limit,
	}: DeleteAccountShortLinksInput): Promise<DeleteAccountShortLinksResult> {
		const links = await this.#links.findAllByAccount(accountId);
		const batch = links.slice(0, limit);
		for (const link of batch) {
			// oxlint-disable-next-line no-await-in-loop -- one link at a time: its entry, then its row
			await this.#directory.remove(link.code);
			// oxlint-disable-next-line no-await-in-loop -- see above
			await this.#links.delete(link.id);
		}
		return {
			status: links.length > batch.length ? "more-left" : "deleted",
			count: batch.length,
		};
	}
}
