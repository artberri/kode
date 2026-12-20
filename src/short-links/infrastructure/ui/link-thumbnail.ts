import type { ReactNode } from "react";

export interface LinkThumbnailProps {
	readonly code: string;
	/** The link's name, for the thumbnail's accessible name. */
	readonly name: string;
	/** The side in px: 76 on a card, 96 in a link's header. */
	readonly size: 76 | 96;
}

/**
 * Draws a link's QR thumbnail. The route gives it, so short-links never imports qr-code: the
 * thumbnail opens the link's QR kodea tab.
 */
export type LinkThumbnail = (props: LinkThumbnailProps) => ReactNode;
