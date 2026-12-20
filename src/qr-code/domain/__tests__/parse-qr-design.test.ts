import { describe, expect, it } from "vitest";

import { parseQrDesign } from "../parse-qr-design";
import { defaultDesign } from "../qr-design";

const DESIGN = defaultDesign("Eskaneatu");

function withChange(change: Record<string, unknown>): unknown {
	return { ...DESIGN, ...change };
}

describe("parseQrDesign", () => {
	it("accepts a design the designer can make, as a copy", () => {
		const result = parseQrDesign(structuredClone(DESIGN));

		expect(result).toStrictEqual({ status: "valid", design: DESIGN });
	});

	it("accepts frame text of 16 characters and none at all", () => {
		expect(parseQrDesign(withChange({ frameText: "a".repeat(16) })).status).toBe("valid");
		expect(parseQrDesign(withChange({ frameText: "" })).status).toBe("valid");
	});

	it.each([
		["a frame the designer doesn't have", withChange({ frame: "banner" })],
		["a dot style it doesn't have", withChange({ dots: "star" })],
		["a corner style it doesn't have", withChange({ corner: "hexagon" })],
		["a centre style it doesn't have", withChange({ centre: "oval" })],
		["frame text over 16 characters", withChange({ frameText: "a".repeat(17) })],
		["frame text that isn't text", withChange({ frameText: 5 })],
		["a field it doesn't have", withChange({ extra: "x" })],
		["a missing field", { ...DESIGN, dots: undefined }],
		["a colour that isn't #RRGGBB", withChange({ colours: { ...DESIGN.colours, qr: "red" } })],
		[
			"a colour that closes the SVG attribute",
			withChange({ colours: { ...DESIGN.colours, frame: '#000000" onload="x' } }),
		],
		["a short colour", withChange({ colours: { ...DESIGN.colours, background: "#fff" } })],
		["a colour that isn't text", withChange({ colours: { ...DESIGN.colours, qr: 0 } })],
		[
			"a colour field it doesn't have",
			withChange({ colours: { ...DESIGN.colours, glow: "#000000" } }),
		],
		["colours that aren't an object", withChange({ colours: "#000000" })],
		["a list", []],
		["null", null],
		["a string", "stamp"],
	])("refuses %s", (_name, input) => {
		expect(parseQrDesign(input)).toStrictEqual({ status: "invalid" });
	});
});
