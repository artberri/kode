import { describe, expect, it } from "vitest";

import { defaultDesign } from "../qr-design";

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
