import { describe, expect, it } from "vitest";

import { defaultCountry } from "../default-country";

describe("defaultCountry", () => {
	it.each([
		{ languages: ["fr-FR", "eu"], country: "FR" },
		{ languages: ["eu"], country: "ES" },
		{ languages: ["en"], country: "US" },
		{ languages: ["es-MX"], country: "MX" },
		{ languages: ["en-GB", "fr-FR"], country: "GB" },
	])("starts on $country for $languages", ({ languages, country }) => {
		expect(defaultCountry(languages)).toBe(country);
	});

	it("skips a tag with no country we know, or that isn't a language tag", () => {
		expect(defaultCountry(["not a tag", "es-419", "de-AT"])).toBe("AT");
	});

	it("falls back to Spain", () => {
		expect(defaultCountry([])).toBe("ES");
		expect(defaultCountry(["es-419"])).toBe("ES");
	});
});
