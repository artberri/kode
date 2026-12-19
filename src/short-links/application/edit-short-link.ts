import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { destinationWithCampaign } from "../domain/campaign";
import {
	finalAddress,
	parseShortLinkDetails,
	type ShortLinkDetailsInvalid,
} from "../domain/short-link-details";
import type { DestinationChecker, UnsafeDestination } from "./destination-checker";
import { findOwnedShortLink } from "./find-owned-short-link";
import type { RedirectDirectory } from "./redirect-directory";
import { saveWithRedirectEntry } from "./save-with-redirect-entry";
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
	| ({ readonly status: "invalid" } & (ShortLinkDetailsInvalid | UnsafeDestination));

/**
 * Changes where the owner's short link leads, its title and its campaign, and rewrites its redirect
 * entry; the code and the status stay, except that a blocked link becomes active once its final
 * address is clean. A new final address, with its campaign, is checked against the blocklist first,
 * and so is a blocked link's, changed or not; any other edit isn't. The link is saved first; when its entry can't be written,
 * the link is saved back as it was and the use case fails, so the person can retry.
 */
export class EditShortLink extends Command<EditShortLinkInput, EditShortLinkResult> {
	protected readonly event = "short_links.edit_short_link";
	readonly #links: ShortLinkRepository;
	readonly #directory: RedirectDirectory;
	readonly #checker: DestinationChecker;

	constructor(
		links: ShortLinkRepository,
		directory: RedirectDirectory,
		checker: DestinationChecker,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#links = links;
		this.#directory = directory;
		this.#checker = checker;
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
		const now = this.clock.now();
		const address = finalAddress(details.details);
		const changed = address !== destinationWithCampaign(link.destination, link.campaign);
		const check = changed || link.status === "blocked";
		if (check && (await this.#checker.unsafe([address])).has(address)) {
			return { status: "invalid", field: "destination", reason: "unsafe-destination" };
		}
		const edited = check
			? link.edit(details.details, now).checked(now).unblock(now)
			: link.edit(details.details, now);
		await saveWithRedirectEntry(
			{ links: this.#links, directory: this.#directory },
			link,
			edited,
		);
		return { status: "edited", code: edited.code };
	}
}
