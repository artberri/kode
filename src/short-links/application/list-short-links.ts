import { Query } from "@/shared/building-blocks";

import type { ShortLinkRepository } from "./short-link-repository";
import { type ShortLinkView, shortLinkViewOf } from "./short-link-view";

/** How many links a page of the list holds. */
export const SHORT_LINKS_PAGE_SIZE = 50;

export interface ListShortLinksInput {
	/** The signed-in account, whose links are listed. */
	readonly accountId: string;
	/** As typed; trimmed, and empty means every link. */
	readonly search?: string | undefined;
	/** The `next` of the page before; missing for the first page. */
	readonly after?: string | undefined;
	/** Lists only the links with one of these codes; every link while missing, none for an empty list. */
	readonly codes?: readonly string[] | undefined;
}

/** A page of links, newest first, the number of links the search matches, and the next page's cursor. */
export interface ListShortLinksResult {
	readonly status: "listed";
	readonly links: readonly ShortLinkView[];
	readonly total: number;
	/** `undefined` on the last page. */
	readonly next: string | undefined;
}

/**
 * The signed-in account's short links, newest first, 50 at a time, keeping those whose title,
 * destination or code holds the search, ignoring case.
 */
export class ListShortLinks extends Query<ListShortLinksInput, ListShortLinksResult> {
	readonly #links: ShortLinkRepository;

	constructor(links: ShortLinkRepository) {
		super();
		this.#links = links;
	}

	protected async handle({
		accountId,
		search,
		after,
		codes,
	}: ListShortLinksInput): Promise<ListShortLinksResult> {
		const trimmed = search?.trim() ?? "";
		const { links, total } = await this.#links.listByAccount(accountId, {
			search: trimmed === "" ? undefined : trimmed,
			after,
			codes,
			limit: SHORT_LINKS_PAGE_SIZE + 1,
		});
		const page = links.slice(0, SHORT_LINKS_PAGE_SIZE);
		return {
			status: "listed",
			links: page.map((link) => shortLinkViewOf(link)),
			total,
			next: links.length > SHORT_LINKS_PAGE_SIZE ? page.at(-1)?.id : undefined,
		};
	}
}
