import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { DeleteLinkView } from "@/short-links/infrastructure/ui/delete-link-view";

import { deleteShortLink } from "../../../../short-link-actions";
import { ownedLink } from "../link";

// /laburdurak/<code>/ezabatu: deleting a link for good, once asked. Another account's code, or an
// unknown one, gives the 404 page.

export function generateMetadata(): Metadata {
	return { title: m.dashboard_link_delete_title(), robots: { index: false } };
}

export default async function DeleteShortLinkPage({
	params,
}: PageProps<"/dashboard/laburdurak/[code]/ezabatu">) {
	const link = await ownedLink((await params).code);
	return <DeleteLinkView link={link} action={deleteShortLink} />;
}
