import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { findOwnedShortLink } from "./find-owned-short-link";
import type { RedirectDirectory } from "./redirect-directory";
import type { ShortLinkRepository } from "./short-link-repository";

export interface DeleteShortLinkInput {
	/** The signed-in account, which must own the link. */
	readonly accountId: string;
	/** The link's code, as the address names it. Never logged. */
	readonly code: string;
}

/** What deleting a short link answers: `deleted`, or `not-found`. */
export type DeleteShortLinkResult =
	| { readonly status: "deleted" }
	| { readonly status: "not-found" };

/**
 * Deletes the owner's short link for good. Its redirect entry goes first, so the link stops
 * redirecting before it leaves the dashboard; when the entry can't be removed, nothing is deleted
 * and the use case fails, so the person can retry. Its code stays taken: it is never reused.
 */
export class DeleteShortLink extends Command<DeleteShortLinkInput, DeleteShortLinkResult> {
	protected readonly event = "short_links.delete_short_link";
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
		code,
	}: DeleteShortLinkInput): Promise<DeleteShortLinkResult> {
		const link = await findOwnedShortLink(this.#links, accountId, code);
		if (link === undefined) {
			return { status: "not-found" };
		}
		await this.#directory.remove(link.code);
		await this.#links.delete(link.id);
		return { status: "deleted" };
	}
}
