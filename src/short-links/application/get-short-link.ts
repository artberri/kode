import { Query } from "@/shared/building-blocks";

import { findOwnedShortLink } from "./find-owned-short-link";
import type { ShortLinkRepository } from "./short-link-repository";
import { type ShortLinkView, shortLinkViewOf } from "./short-link-view";

export interface GetShortLinkInput {
	/** The signed-in account, which must own the link. */
	readonly accountId: string;
	/** The link's code, as the address names it. */
	readonly code: string;
}

/** The link, or `not-found`, alike for an unknown code and another account's. */
export type GetShortLinkResult =
	| { readonly status: "found"; readonly link: ShortLinkView }
	| { readonly status: "not-found" };

/** The owner's short link under a code, for its page in the dashboard. */
export class GetShortLink extends Query<GetShortLinkInput, GetShortLinkResult> {
	readonly #links: ShortLinkRepository;

	constructor(links: ShortLinkRepository) {
		super();
		this.#links = links;
	}

	protected async handle({ accountId, code }: GetShortLinkInput): Promise<GetShortLinkResult> {
		const link = await findOwnedShortLink(this.#links, accountId, code);
		return link === undefined
			? { status: "not-found" }
			: { status: "found", link: shortLinkViewOf(link) };
	}
}
