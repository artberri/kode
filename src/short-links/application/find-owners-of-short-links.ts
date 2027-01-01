import { Query } from "@/shared/building-blocks";

import type { ShortLinkRepository } from "./short-link-repository";

/** The owner of each of the links that exist; the ids of links that don't are left out. */
export interface FindOwnersOfShortLinksResult {
	readonly status: "found";
	readonly owners: readonly { readonly shortLinkId: string; readonly accountId: string }[];
}

/** Which of some links still exist and whose they are: what the stats slice asks before it totals hits. */
export class FindOwnersOfShortLinks extends Query<readonly string[], FindOwnersOfShortLinksResult> {
	readonly #links: ShortLinkRepository;

	constructor(links: ShortLinkRepository) {
		super();
		this.#links = links;
	}

	protected async handle(ids: readonly string[]): Promise<FindOwnersOfShortLinksResult> {
		const owners = await this.#links.findOwners(ids);
		return {
			status: "found",
			owners: owners.map(({ id, accountId }) => ({ shortLinkId: id, accountId })),
		};
	}
}
