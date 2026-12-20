import { GetLinkQrDesign } from "@/qr-code/application/get-link-qr-design";
import { LinkQrDesigner } from "@/qr-code/infrastructure/ui/link-qr-designer";
import type { ShortLinkView } from "@/short-links/application/short-link-view";
import { linkName } from "@/short-links/infrastructure/ui/link-name";
import { BLOCKED_LINK_PAGE } from "@/short-links/infrastructure/web/paths";

import { requestContainer } from "../../../../container";
import { saveLinkQrDesign } from "../../../../link-qr-design-actions";
import { signedInSession } from "../../../session";

/**
 * The link's QR designer on its saved design, or the default one: with a notice when the saved one
 * can't be read. A blocked link's code can't be downloaded or saved.
 */
export async function SavedLinkQrDesigner({ link }: { readonly link: ShortLinkView }) {
	const session = await signedInSession();
	const saved = await requestContainer()
		.get(GetLinkQrDesign)
		.execute({ accountId: session.accountId, code: link.code });
	return (
		<LinkQrDesigner
			code={link.code}
			name={linkName(link)}
			destinationHost={new URL(link.destination).host}
			downloadable={link.status !== "blocked"}
			blockedPage={`kode.eus${BLOCKED_LINK_PAGE}`}
			savedDesign={saved.status === "saved" ? saved.design : undefined}
			unreadable={saved.status === "unreadable"}
			save={saveLinkQrDesign}
		/>
	);
}
