import { Query } from "@/shared/building-blocks";

import type { ShortLinkRepository } from "./short-link-repository";

/** Each account that owns a short link, once, in no particular order. */
export interface ListShortLinkOwnersResult {
	readonly status: "listed";
	readonly accountIds: readonly string[];
}

/** The accounts that own short links: what the nightly reconciliation checks still exist. */
export class ListShortLinkOwners extends Query<void, ListShortLinkOwnersResult> {
	readonly #links: ShortLinkRepository;

	constructor(links: ShortLinkRepository) {
		super();
		this.#links = links;
	}

	protected async handle(): Promise<ListShortLinkOwnersResult> {
		return { status: "listed", accountIds: await this.#links.ownerIds() };
	}
}
