import { GetLinkQrDesign } from "@/qr-code/application/get-link-qr-design";
import { ListLinkQrDesigns } from "@/qr-code/application/list-link-qr-designs";
import type { QrDesign } from "@/qr-code/domain/qr-design";
import { LinkQrThumbnail } from "@/qr-code/infrastructure/ui/link-qr-thumbnail";
import { m } from "@/shared/i18n/paraglide/messages";
import type { LinkThumbnail } from "@/short-links/infrastructure/ui/link-thumbnail";
import { linkQrPagePath } from "@/short-links/infrastructure/web/paths";

import { requestContainer } from "../../container";
import { signedInSession } from "../session";

/**
 * The QR thumbnail of a link's card and header: qr-code draws it, short-links says where it leads
 * and what it is called, and this route joins them. A link without a saved design, or with one
 * that can't be read, gets the default design.
 */
function thumbnailOf(designs: ReadonlyMap<string, QrDesign>): LinkThumbnail {
	return ({ code, name, size }) => (
		<LinkQrThumbnail
			code={code}
			href={linkQrPagePath(code)}
			label={m.dashboard_link_qr_thumbnail({ name })}
			size={size}
			design={designs.get(code)}
		/>
	);
}

/** The thumbnails of the account's links on a list page: its saved designs, read at once. */
export async function accountThumbnails(): Promise<LinkThumbnail> {
	const session = await signedInSession();
	const { designs } = await requestContainer()
		.get(ListLinkQrDesigns)
		.execute({ accountId: session.accountId });
	return thumbnailOf(new Map(designs.map(({ code, design }) => [code, design])));
}

/** The thumbnail in the header of one of the account's link pages: that link's saved design. */
export async function linkThumbnail(code: string): Promise<LinkThumbnail> {
	const session = await signedInSession();
	const result = await requestContainer()
		.get(GetLinkQrDesign)
		.execute({ accountId: session.accountId, code });
	return thumbnailOf(result.status === "saved" ? new Map([[code, result.design]]) : new Map());
}
