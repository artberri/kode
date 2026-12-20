import { describe, expect, it } from "vitest";

import { defaultDesign } from "../../qr-design";
import { GOLDEN_FIXTURES } from "../__testing__/golden-fixtures";
import { QR_DESIGN_VERSION, storedDesignJson, upgradeStoredDesign } from "../index";

const DESIGN = defaultDesign("Eskaneatu");

describe("upgradeStoredDesign", () => {
	// The upgrade checks its result against today's rules, so `upgraded` is a valid current design.
	it.each(GOLDEN_FIXTURES)(
		"reads the stored design of version $version as a valid current one",
		({ version, data }) => {
			expect(upgradeStoredDesign(version, data).status).toBe("upgraded");
		},
	);

	it("has a golden fixture for every version up to the current one", () => {
		const versions = GOLDEN_FIXTURES.map(({ version }) => version);

		expect(versions).toStrictEqual(
			Array.from({ length: QR_DESIGN_VERSION }, (_unused, index) => index + 1),
		);
	});

	it("reads what it writes", () => {
		const written: unknown = JSON.parse(storedDesignJson(DESIGN));

		expect(upgradeStoredDesign(QR_DESIGN_VERSION, written)).toStrictEqual({
			status: "upgraded",
			design: DESIGN,
		});
	});

	it.each([
		["a newer version than the code's", QR_DESIGN_VERSION + 1, DESIGN],
		["version 0", 0, DESIGN],
		["a version that isn't a whole number", 1.5, DESIGN],
		["corrupt data", 1, "not a design"],
		["null", 1, null],
		[
			"a colour that isn't #RRGGBB",
			1,
			{ ...DESIGN, colours: { ...DESIGN.colours, qr: 'red"' } },
		],
		["an unknown field", 1, { ...DESIGN, glow: true }],
		["an unknown style", 1, { ...DESIGN, frame: "banner" }],
		["frame text over 16 characters", 1, { ...DESIGN, frameText: "x".repeat(17) }],
	])("answers unreadable for %s", (_name, version, data) => {
		expect(upgradeStoredDesign(version, data)).toStrictEqual({ status: "unreadable" });
	});
});
