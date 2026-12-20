import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { LinkStatsView } from "@/short-links/infrastructure/ui/link-tab-views";
import { LINKS_PAGE, SHORT_LINK_PREFIX } from "@/short-links/infrastructure/web/paths";

import { pauseShortLink, resumeShortLink } from "../../../../short-link-actions";
import { BackLink } from "../../back-link";
import { linkThumbnail } from "../../link-thumbnail";
import { ownedLink } from "../link";

// /laburdurak/<code>/estatistikak: a link's page, its Estatistikak tab, "laster" until the stats (E5).
// Another account's code, or an unknown one, gives the 404 page.

export async function generateMetadata({
	params,
}: PageProps<"/dashboard/laburdurak/[code]/estatistikak">): Promise<Metadata> {
	const link = await ownedLink((await params).code);
	return { title: `${SHORT_LINK_PREFIX}${link.code}`, robots: { index: false } };
}

export default async function ShortLinkStatsPage({
	params,
}: PageProps<"/dashboard/laburdurak/[code]/estatistikak">) {
	const link = await ownedLink((await params).code);
	return (
		<div className="flex flex-col gap-space-7">
			<BackLink href={LINKS_PAGE}>{m.dashboard_links_back_to_list()}</BackLink>
			<LinkStatsView
				link={link}
				pause={pauseShortLink}
				resume={resumeShortLink}
				thumbnail={await linkThumbnail(link.code)}
			/>
		</div>
	);
}
