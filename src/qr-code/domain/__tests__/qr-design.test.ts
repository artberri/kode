import { describe, expect, it } from "vitest";

import { defaultDesign, sameDesign } from "../qr-design";

describe("defaultDesign", () => {
	it("is the A2 sticker in the KODE colours", () => {
		expect(defaultDesign("Eskaneatu")).toEqual({
			frame: "stamp",
			dots: "round",
			corner: "circle",
			centre: "circle",
			colours: {
				qr: "#2A1740",
				background: "#FFFFFF",
				frame: "#6B3FA8",
				frameText: "#FFFFFF",
			},
			frameText: "Eskaneatu",
		});
	});

	it("puts the text it is given on the frame, so the domain holds no copy", () => {
		expect(defaultDesign("Scan me").frameText).toBe("Scan me");
	});
});

describe("sameDesign", () => {
	it("is true for the same choices, however the object was built", () => {
		const a = defaultDesign("Eskaneatu");
		const b = { ...a, colours: { ...a.colours } };

		expect(sameDesign(a, b)).toBe(true);
	});

	it.each([
		["frame", { frame: "none" }],
		["dots", { dots: "square" }],
		["corner", { corner: "square" }],
		["centre", { centre: "square" }],
		["frame text", { frameText: "Kaixo" }],
	] as const)("is false when the %s differs", (_name, change) => {
		const a = defaultDesign("Eskaneatu");

		expect(sameDesign(a, { ...a, ...change })).toBe(false);
	});

	it.each(["qr", "background", "frame", "frameText"] as const)(
		"is false when the %s colour differs",
		(key) => {
			const a = defaultDesign("Eskaneatu");

			expect(sameDesign(a, { ...a, colours: { ...a.colours, [key]: "#010203" } })).toBe(
				false,
			);
		},
	);
});
