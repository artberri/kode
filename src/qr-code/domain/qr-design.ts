import type { HexColor } from "./colour";

export type FrameStyle = "none" | "label" | "stamp" | "clipboard" | "ticket";
export type DotStyle = "square" | "round" | "smooth" | "diamond";
export type CornerStyle = "square" | "rounded" | "circle";

export interface QrColours {
	readonly qr: HexColor;
	readonly background: HexColor;
	readonly frame: HexColor;
	readonly frameText: HexColor;
}

/** Everything people can choose about how their QR code looks. */
export interface QrDesign {
	readonly frame: FrameStyle;
	readonly dots: DotStyle;
	/** The outer ring of the three finder patterns. */
	readonly corner: CornerStyle;
	/** The solid centre of the three finder patterns. */
	readonly centre: CornerStyle;
	readonly colours: QrColours;
	readonly frameText: string;
}

export const MAX_FRAME_TEXT_LENGTH = 16;

/**
 * The design the generator opens with: the A2 sticker in the KODE colours, with the frame text the
 * UI gives it, so the words follow the page's language.
 */
export function defaultDesign(frameText: string): QrDesign {
	return {
		frame: "stamp",
		dots: "round",
		corner: "circle",
		centre: "circle",
		colours: { qr: "#2A1740", background: "#FFFFFF", frame: "#6B3FA8", frameText: "#FFFFFF" },
		frameText,
	};
}

/** Whether two designs make the same code: every choice alike, whatever the order of the keys. */
export function sameDesign(a: QrDesign, b: QrDesign): boolean {
	return (
		a.frame === b.frame &&
		a.dots === b.dots &&
		a.corner === b.corner &&
		a.centre === b.centre &&
		a.frameText === b.frameText &&
		a.colours.qr === b.colours.qr &&
		a.colours.background === b.colours.background &&
		a.colours.frame === b.colours.frame &&
		a.colours.frameText === b.colours.frameText
	);
}
