import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { parseShortLinkDetails, type ShortLinkDetailsInvalid } from "../domain/short-link-details";
import { findOwnedShortLink } from "./find-owned-short-link";
import { type RedirectDirectory, redirectEntryOf } from "./redirect-directory";
import type { ShortLinkRepository } from "./short-link-repository";

export interface EditShortLinkInput {
	/** The signed-in account, which must own the link. */
	readonly accountId: string;
	/** The link's code, as the address names it. Never logged. */
	readonly code: string;
	/** As typed. Never logged, nor are the title and the campaign's fields. */
	readonly destination: string;
	readonly title?: string | undefined;
	readonly source?: string | undefined;
	readonly medium?: string | undefined;
	readonly campaign?: string | undefined;
}

/** What editing a short link answers: its code, `not-found`, or the first field refused and why. */
export type EditShortLinkResult =
	| { readonly status: "edited"; readonly code: string }
	| { readonly status: "not-found" }
	| ({ readonly status: "invalid" } & ShortLinkDetailsInvalid);

/**
 * Changes where the owner's short link leads, its title and its campaign, and rewrites its redirect
 * entry; the code and the status stay. The link is saved first; when its entry can't be written,
 * the link is saved back as it was and the use case fails, so the person can retry.
 */
export class EditShortLink extends Command<EditShortLinkInput, EditShortLinkResult> {
	protected readonly event = "short_links.edit_short_link";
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

	protected async handle(input: EditShortLinkInput): Promise<EditShortLinkResult> {
		const link = await findOwnedShortLink(this.#links, input.accountId, input.code);
		if (link === undefined) {
			return { status: "not-found" };
		}
		const details = parseShortLinkDetails(input);
		if (details.status === "invalid") {
			return details;
		}
		const edited = link.edit(details.details, this.clock.now());
		await this.#links.save(edited);
		try {
			await this.#directory.put(edited.code, redirectEntryOf(edited));
		} catch (error) {
			await this.#links.save(link);
			throw error;
		}
		return { status: "edited", code: edited.code };
	}
}
