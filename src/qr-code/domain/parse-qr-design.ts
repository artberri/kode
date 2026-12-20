import { type HexColor, isHexColor } from "./colour";
import {
	type CornerStyle,
	type DotStyle,
	type FrameStyle,
	MAX_FRAME_TEXT_LENGTH,
	type QrColours,
	type QrDesign,
} from "./qr-design";

const FRAME_STYLES: readonly FrameStyle[] = ["none", "label", "stamp", "clipboard", "ticket"];
const DOT_STYLES: readonly DotStyle[] = ["square", "round", "smooth", "diamond"];
const CORNER_STYLES: readonly CornerStyle[] = ["square", "rounded", "circle"];
const DESIGN_FIELDS = ["frame", "dots", "corner", "centre", "colours", "frameText"];
const COLOUR_FIELDS = ["qr", "background", "frame", "frameText"];

export type QrDesignResult =
	| { readonly status: "valid"; readonly design: QrDesign }
	| { readonly status: "invalid" };

const INVALID: QrDesignResult = { status: "invalid" };

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether the record has exactly these keys: a field the designer doesn't have is refused. */
function hasExactly(record: Readonly<Record<string, unknown>>, keys: readonly string[]): boolean {
	const own = Object.keys(record);
	return own.length === keys.length && keys.every((key) => own.includes(key));
}

function oneOf<Option extends string>(
	options: readonly Option[],
	value: unknown,
): Option | undefined {
	return options.find((option) => option === value);
}

function colourOf(value: unknown): HexColor | undefined {
	return typeof value === "string" && isHexColor(value) ? value : undefined;
}

function coloursOf(value: unknown): QrColours | undefined {
	if (!isRecord(value) || !hasExactly(value, COLOUR_FIELDS)) {
		return undefined;
	}
	const qr = colourOf(value["qr"]);
	const background = colourOf(value["background"]);
	const frame = colourOf(value["frame"]);
	const frameText = colourOf(value["frameText"]);
	return qr === undefined ||
		background === undefined ||
		frame === undefined ||
		frameText === undefined
		? undefined
		: { qr, background, frame, frameText };
}

/**
 * Checks what a person's browser sent as a design: styles the designer offers, `#RRGGBB` colours,
 * frame text of at most 16 characters, and no other field. The design it answers is a copy built
 * field by field, so nothing else gets through, and with these bounds it never takes over 2 KB as
 * JSON, the most a stored design may.
 */
export function parseQrDesign(input: unknown): QrDesignResult {
	if (!isRecord(input) || !hasExactly(input, DESIGN_FIELDS)) {
		return INVALID;
	}
	const frame = oneOf(FRAME_STYLES, input["frame"]);
	const dots = oneOf(DOT_STYLES, input["dots"]);
	const corner = oneOf(CORNER_STYLES, input["corner"]);
	const centre = oneOf(CORNER_STYLES, input["centre"]);
	const colours = coloursOf(input["colours"]);
	const frameText = input["frameText"];
	if (
		frame === undefined ||
		dots === undefined ||
		corner === undefined ||
		centre === undefined ||
		colours === undefined ||
		typeof frameText !== "string" ||
		frameText.length > MAX_FRAME_TEXT_LENGTH
	) {
		return INVALID;
	}
	const design: QrDesign = { frame, dots, corner, centre, colours, frameText };
	return { status: "valid", design };
}
