import type { Metadata } from "next";

import { LinkQrDesigner } from "@/qr-code/infrastructure/ui/link-qr-designer";
import { m } from "@/shared/i18n/paraglide/messages";
import { linkName } from "@/short-links/infrastructure/ui/link-name";
import { LinkTabView } from "@/short-links/infrastructure/ui/link-tab-views";
import {
	BLOCKED_LINK_PAGE,
	LINKS_PAGE,
	SHORT_LINK_PREFIX,
} from "@/short-links/infrastructure/web/paths";

import { pauseShortLink, resumeShortLink } from "../../../../short-link-actions";
import { BackLink } from "../../back-link";
import { linkThumbnail } from "../../link-thumbnail";
import { ownedLink } from "../link";

// /laburdurak/<code>/qr: a link's page, its QR kodea tab: the link's dynamic QR code, designed and
// downloaded. A blocked link's code can't be downloaded. Another account's code, or an unknown
// one, gives the 404 page.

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
			<LinkTabView
				link={link}
				tab="qr"
				pause={pauseShortLink}
				resume={resumeShortLink}
				thumbnail={linkThumbnail}
			>
				<LinkQrDesigner
					code={link.code}
					name={linkName(link)}
					destinationHost={new URL(link.destination).host}
					downloadable={link.status !== "blocked"}
					blockedPage={`kode.eus${BLOCKED_LINK_PAGE}`}
				/>
			</LinkTabView>
		</div>
	);
}
