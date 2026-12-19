import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { LinkQrView } from "@/short-links/infrastructure/ui/link-soon-views";
import { LINKS_PAGE, SHORT_LINK_PREFIX } from "@/short-links/infrastructure/web/paths";

import { pauseShortLink, resumeShortLink } from "../../../../short-link-actions";
import { BackLink } from "../../back-link";
import { ownedLink } from "../link";

// /laburdurak/<code>/qr: a link's page, its QR kodea tab, "laster" until the dynamic QR codes (E3).
// Another account's code, or an unknown one, gives the 404 page.

export async function generateMetadata({
	params,
}: PageProps<"/dashboard/laburdurak/[code]/qr">): Promise<Metadata> {
	const link = await ownedLink((await params).code);
	return { title: `${SHORT_LINK_PREFIX}${link.code}`, robots: { index: false } };
}

export default async function ShortLinkQrPage({
	params,
}: PageProps<"/dashboard/laburdurak/[code]/qr">) {
	const link = await ownedLink((await params).code);
	return (
		<div className="flex flex-col gap-space-7">
			<BackLink href={LINKS_PAGE}>{m.dashboard_links_back_to_list()}</BackLink>
			<LinkQrView link={link} pause={pauseShortLink} resume={resumeShortLink} />
		</div>
	);
}
