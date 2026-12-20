import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { LinkPageView } from "@/short-links/infrastructure/ui/link-page-view";
import {
	LINK_PAGE_NOTICES,
	type LinkPageNotice,
	LINKS_PAGE,
	SHORT_LINK_PREFIX,
} from "@/short-links/infrastructure/web/paths";

import { editShortLink, pauseShortLink, resumeShortLink } from "../../../short-link-actions";
import { BackLink } from "../back-link";
import { linkThumbnail } from "../link-thumbnail";
import { ownedLink } from "./link";

// /laburdurak/<code>: a link's page and its Laburdura tab. Another account's code, or an unknown
// one, gives the 404 page.

export async function generateMetadata({
	params,
}: PageProps<"/dashboard/laburdurak/[code]">): Promise<Metadata> {
	const link = await ownedLink((await params).code);
	return { title: `${SHORT_LINK_PREFIX}${link.code}`, robots: { index: false } };
}

/** What the query asks the page to announce, if anything. */
function noticeOf(query: Readonly<Record<string, unknown>>): LinkPageNotice | undefined {
	if (query[LINK_PAGE_NOTICES.created] !== undefined) {
		return "created";
	}
	return query[LINK_PAGE_NOTICES.saved] === undefined ? undefined : "saved";
}

export default async function ShortLinkPage({
	params,
	searchParams,
}: PageProps<"/dashboard/laburdurak/[code]">) {
	const link = await ownedLink((await params).code);
	return (
		<div className="flex flex-col gap-space-7">
			<BackLink href={LINKS_PAGE}>{m.dashboard_links_back_to_list()}</BackLink>
			<LinkPageView
				link={link}
				notice={noticeOf(await searchParams)}
				edit={editShortLink}
				pause={pauseShortLink}
				resume={resumeShortLink}
				thumbnail={await linkThumbnail(link.code)}
			/>
		</div>
	);
}
