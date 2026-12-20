import { LinkQrThumbnail } from "@/qr-code/infrastructure/ui/link-qr-thumbnail";
import { m } from "@/shared/i18n/paraglide/messages";
import type { LinkThumbnail } from "@/short-links/infrastructure/ui/link-thumbnail";
import { linkQrPagePath } from "@/short-links/infrastructure/web/paths";

/**
 * The QR thumbnail of a link's card and header: qr-code draws it, short-links says where it leads
 * and what it is called, and this route joins them.
 */
export const linkThumbnail: LinkThumbnail = ({ code, name, size }) => (
	<LinkQrThumbnail
		code={code}
		href={linkQrPagePath(code)}
		label={m.dashboard_link_qr_thumbnail({ name })}
		size={size}
	/>
);
