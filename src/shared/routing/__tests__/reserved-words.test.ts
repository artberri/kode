import { describe, expect, it } from "vitest";

import { pages } from "../pages";
import { isReservedWord } from "../reserved-words";

describe("isReservedWord", () => {
	it.each(["prezioak", "precios", "pricing", "nola-erabili", "como-funciona", "how-it-works"])(
		"reserves the site page slug %s",
		(slug) => {
			expect(isReservedWord(slug)).toBe(true);
		},
	);

	it("reserves every slug of every site page in every language", () => {
		const slugs = pages
			.flatMap((page) => [page.eu, page.es, page.en])
			.filter((slug) => slug !== "");

		expect(slugs.filter((slug) => !isReservedWord(slug))).toEqual([]);
	});

	it.each(["norentzat", "zuretzat", "erabilerak"])(
		"reserves the audience page slug %s, alternates included",
		(slug) => {
			expect(isReservedWord(slug)).toBe(true);
		},
	);

	it.each([
		["a language code", ["eu", "es", "en", "fr"]],
		[
			"a system word or prefix",
			[
				"k",
				"q",
				"api",
				"app",
				"_next",
				"sartu",
				"kontua",
				"ezarpenak",
				"stats",
				"pro",
				"help",
			],
		],
		["the dashboard's name", ["dashboard", "panela", "arbela"]],
		["a folder of public/", ["fonts"]],
		["KODE itself", ["kode", "kodeeus"]],
		["a word reserved for later", ["blog", "berriak", "api-docs", "status", "egoera", "mcp"]],
	])("reserves %s", (_kind, words) => {
		expect(words.filter((word) => !isReservedWord(word))).toEqual([]);
	});

	it.each(["dj-kairo", "amaia", "musikariak", "kode-fan", ""])("leaves %j free", (name) => {
		expect(isReservedWord(name)).toBe(false);
	});

	it.each(["Prezioak", "PREZIOAK", " prezioak ", "\tArbela\n"])(
		"ignores case and surrounding spaces in %j",
		(name) => {
			expect(isReservedWord(name)).toBe(true);
		},
	);
});
