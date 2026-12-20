import { linkQrPagePath } from "../../web/paths";
import type { LinkThumbnail } from "../link-thumbnail";

/** Stands in for the route's QR thumbnail: a link to the QR tab, named as the real one is. */
export const stubThumbnail: LinkThumbnail = ({ code, name, size }) => (
	<a href={linkQrPagePath(code)} aria-label={`QR kodea: ${name}`} data-size={size}>
		QR
	</a>
);
