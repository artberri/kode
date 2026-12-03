import { describe, expect, it } from "vitest";

import { contrastOf } from "../contrast";
import { PALETTE_PRESETS, presetMatching } from "../palette-presets";
import { defaultDesign } from "../qr-design";

describe("PALETTE_PRESETS", () => {
	it("offers the six design-system palettes, in order", () => {
		expect(PALETTE_PRESETS.map((preset) => preset.id)).toEqual([
			"violet",
			"lilac",
			"mint",
			"peach",
			"butter",
			"night",
		]);
	});

	it.each(PALETTE_PRESETS)("keeps the QR dark on a light background in $id", ({ colours }) => {
		expect(contrastOf(colours.qr, colours.background)).toBe("ok");
	});
});

describe("presetMatching", () => {
	it.each(PALETTE_PRESETS)("finds $id from its own four colours", ({ id, colours }) => {
		expect(presetMatching(colours)).toBe(id);
	});

	it("matches the default design to violet", () => {
		expect(presetMatching(defaultDesign("Eskaneatu").colours)).toBe("violet");
	});

	it("ignores the case of the hex digits, as colour inputs give lowercase", () => {
		expect(
			presetMatching({
				qr: "#2a1740",
				background: "#ffffff",
				frame: "#6b3fa8",
				frameText: "#ffffff",
			}),
		).toBe("violet");
	});

	it("matches none once any one colour differs", () => {
		expect(
			presetMatching({ ...defaultDesign("Eskaneatu").colours, frameText: "#FFFFFE" }),
		).toBeUndefined();
	});
});
