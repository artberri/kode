// Version 1 of a stored design. Frozen: never edit it to follow `QrDesign`. A change to the stored
// shape adds a `v2.ts` and an upgrade step from this one (docs/decisions/0035-saved-qr-designs.md).

/** A design as version 1 stores it, apart from `QrDesign`, which moves on. */
export interface StoredQrDesignV1 {
	readonly frame: "none" | "label" | "stamp" | "clipboard" | "ticket";
	readonly dots: "square" | "round" | "smooth" | "diamond";
	readonly corner: "square" | "rounded" | "circle";
	readonly centre: "square" | "rounded" | "circle";
	readonly colours: {
		readonly qr: string;
		readonly background: string;
		readonly frame: string;
		readonly frameText: string;
	};
	readonly frameText: string;
}

const FRAMES = ["none", "label", "stamp", "clipboard", "ticket"] as const;
const DOTS = ["square", "round", "smooth", "diamond"] as const;
const CORNERS = ["square", "rounded", "circle"] as const;
const FIELDS = ["frame", "dots", "corner", "centre", "colours", "frameText"];
const COLOUR_FIELDS = ["qr", "background", "frame", "frameText"];
const HEX_COLOUR = /^#[0-9a-f]{6}$/iu;
const MAX_FRAME_TEXT = 16;

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

function colourOf(value: unknown): string | undefined {
	return typeof value === "string" && HEX_COLOUR.test(value) ? value : undefined;
}

/** Reads parsed JSON as a version 1 design, copying it field by field; `undefined` when it isn't one. */
export function readStoredDesignV1(data: unknown): StoredQrDesignV1 | undefined {
	if (!isRecord(data) || !hasExactly(data, FIELDS)) {
		return undefined;
	}
	const colours = data["colours"];
	if (!isRecord(colours) || !hasExactly(colours, COLOUR_FIELDS)) {
		return undefined;
	}
	const frame = oneOf(FRAMES, data["frame"]);
	const dots = oneOf(DOTS, data["dots"]);
	const corner = oneOf(CORNERS, data["corner"]);
	const centre = oneOf(CORNERS, data["centre"]);
	const qr = colourOf(colours["qr"]);
	const background = colourOf(colours["background"]);
	const frameColour = colourOf(colours["frame"]);
	const frameTextColour = colourOf(colours["frameText"]);
	const frameText = data["frameText"];
	if (
		frame === undefined ||
		dots === undefined ||
		corner === undefined ||
		centre === undefined ||
		qr === undefined ||
		background === undefined ||
		frameColour === undefined ||
		frameTextColour === undefined ||
		typeof frameText !== "string" ||
		frameText.length > MAX_FRAME_TEXT
	) {
		return undefined;
	}
	return {
		frame,
		dots,
		corner,
		centre,
		colours: { qr, background, frame: frameColour, frameText: frameTextColour },
		frameText,
	};
}
