import { describe, expect, it } from "vitest";

import { m } from "@/shared/i18n/paraglide/messages";

describe("the compiled messages", () => {
	it("return their Basque text, with the parameters filled in", () => {
		expect(m.home_hero_start()).toBe("Hasi orain");
		expect(m.home_hero_sample_alt({ link: "https://kode.eus/" })).toBe(
			"QR kodearen adibidea: https://kode.eus/",
		);
	});

	// These hold at type level: `bun run typecheck` fails if either line becomes valid.
	it("are typed, so a missing key or a missing parameter fails the type check", () => {
		// @ts-expect-error -- no message has this key
		const missingKey: keyof typeof m = "home_no_such_message";
		// @ts-expect-error -- the sample's alt text needs its link
		const missingParameter: Parameters<typeof m.home_hero_sample_alt>[0] = {};
		expect([missingKey, missingParameter]).toHaveLength(2);
	});
});
