import type { FindOwnersOfShortLinks } from "@/short-links/application/find-owners-of-short-links";
import type { LinkOwners } from "@/stats/application/link-owners";

/**
 * Answers the stats slice's question "whose are these links?" with the short-links slice's query:
 * the jobs Worker is where the two meet, since a slice imports no other (docs/decisions/0031).
 */
export class ShortLinkOwners implements LinkOwners {
	readonly #find: Pick<FindOwnersOfShortLinks, "execute">;

	constructor(find: Pick<FindOwnersOfShortLinks, "execute">) {
		this.#find = find;
	}

	async ownersOf(shortLinkIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
		const { owners } = await this.#find.execute(shortLinkIds);
		return new Map(owners.map(({ shortLinkId, accountId }) => [shortLinkId, accountId]));
	}
}
