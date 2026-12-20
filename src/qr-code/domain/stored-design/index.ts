import { parseQrDesign } from "../parse-qr-design";
import type { QrDesign } from "../qr-design";
import { readStoredDesignV1 } from "./v1";

/**
 * The version a design is written in. Every change to the stored shape bumps it, an added option
 * too: add the version's frozen type, an upgrade step from the one before, and a golden fixture in
 * `__testing__/` (docs/decisions/0035-saved-qr-designs.md).
 */
export const QR_DESIGN_VERSION = 1;

export type UpgradedDesign =
	| { readonly status: "upgraded"; readonly design: QrDesign }
	| { readonly status: "unreadable" };

const UNREADABLE: UpgradedDesign = { status: "unreadable" };

/**
 * A stored design as the current `QrDesign`: read as its own version's shape, then upgraded one
 * version at a time. `unreadable` for a version this code doesn't know (a newer one, after a
 * rollback), data that isn't a design of its version, and a design that fails today's checks, since
 * its colours reach SVG attributes.
 */
export function upgradeStoredDesign(version: number, data: unknown): UpgradedDesign {
	if (!Number.isInteger(version) || version < 1 || version > QR_DESIGN_VERSION) {
		return UNREADABLE;
	}
	// Each version's step goes here, from the stored version up to the current one.
	const stored = readStoredDesignV1(data);
	if (stored === undefined) {
		return UNREADABLE;
	}
	const current = parseQrDesign(stored);
	return current.status === "valid" ? { status: "upgraded", design: current.design } : UNREADABLE;
}

/** A design as JSON in the current version's shape, to store beside `QR_DESIGN_VERSION`. */
export function storedDesignJson(design: QrDesign): string {
	return JSON.stringify({
		frame: design.frame,
		dots: design.dots,
		corner: design.corner,
		centre: design.centre,
		colours: {
			qr: design.colours.qr,
			background: design.colours.background,
			frame: design.colours.frame,
			frameText: design.colours.frameText,
		},
		frameText: design.frameText,
	});
}
