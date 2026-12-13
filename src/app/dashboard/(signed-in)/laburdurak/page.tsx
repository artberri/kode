import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { ListShortLinks } from "@/short-links/application/list-short-links";
import { LinksView } from "@/short-links/infrastructure/ui/links-view";
import {
	CREATED_LINK_PARAM,
	NEXT_PAGE_PARAM,
	SEARCH_PARAM,
} from "@/short-links/infrastructure/web/paths";

import { requestContainer } from "../../container";
import { pasteShortLink, pauseShortLink, resumeShortLink } from "../../short-link-actions";
import { signedInSession } from "../session";

// /laburdurak: the account's short links, searched and paged by the query.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_links(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

/** A query parameter's one value: the first when it is repeated, `undefined` when it is missing. */
function single(value: string | readonly string[] | undefined): string | undefined {
	return typeof value === "string" ? value : value?.[0];
}

export default async function Links({ searchParams }: PageProps<"/dashboard/laburdurak">) {
	const session = await signedInSession();
	const query = await searchParams;
	const search = single(query[SEARCH_PARAM])?.trim() ?? "";
	const result = await requestContainer()
		.get(ListShortLinks)
		.execute({ accountId: session.accountId, search, after: single(query[NEXT_PAGE_PARAM]) });
	// Announced only when it is the account's own link on this page, so no address can put
	// another code in the notice.
	const created = single(query[CREATED_LINK_PARAM]);
	return (
		<LinksView
			links={result.links}
			total={result.total}
			next={result.next}
			search={search}
			created={result.links.some((link) => link.code === created) ? created : undefined}
			paste={pasteShortLink}
			pause={pauseShortLink}
			resume={resumeShortLink}
		/>
	);
}
