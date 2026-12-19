import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { findOwnedShortLink } from "./find-owned-short-link";
import type { RedirectDirectory } from "./redirect-directory";
import { saveWithRedirectEntry } from "./save-with-redirect-entry";
import type { ShortLinkRepository } from "./short-link-repository";

export interface ResumeShortLinkInput {
	/** The signed-in account, which must own the link. */
	readonly accountId: string;
	/** The link's code, as the address names it. Never logged. */
	readonly code: string;
}

/**
 * What resuming a short link answers: `resumed`, also when it was already, `blocked` for a link
 * blocked for its destination, which only a safe destination unblocks, or `not-found`.
 */
export type ResumeShortLinkResult =
	| { readonly status: "resumed" | "blocked" }
	| { readonly status: "not-found" };

/**
 * Resumes the owner's paused short link: its redirect entry redirects again. Resuming an active
 * link changes nothing and succeeds. The link is saved first; when its entry can't be written,
 * the link is saved back as it was and the use case fails, so the person can retry.
 */
export class ResumeShortLink extends Command<ResumeShortLinkInput, ResumeShortLinkResult> {
	protected readonly event = "short_links.resume_short_link";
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
	}: ResumeShortLinkInput): Promise<ResumeShortLinkResult> {
		const link = await findOwnedShortLink(this.#links, accountId, code);
		if (link === undefined) {
			return { status: "not-found" };
		}
		if (link.status === "blocked") {
			return { status: "blocked" };
		}
		const changed = link.resume(this.clock.now());
		if (changed !== link) {
			await saveWithRedirectEntry(
				{ links: this.#links, directory: this.#directory },
				link,
				changed,
			);
		}
		return { status: "resumed" };
	}
}
