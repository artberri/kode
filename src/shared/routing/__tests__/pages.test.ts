import { describe, expect, it } from "vitest";

import { pages, SITE_LANGUAGES, slugsOf } from "../pages";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

describe("pages", () => {
	it.each(SITE_LANGUAGES)("gives no two site pages the same slug in %s", (language) => {
		const slugs = pages.map((page) => page[language]);

		expect(new Set(slugs).size).toBe(slugs.length);
	});

	it("leaves only the home page's slug empty", () => {
		const empty = pages.filter((page) =>
			SITE_LANGUAGES.some((language) => page[language] === ""),
		);

		expect(empty.map((page) => page.id)).toEqual(["home"]);
	});

	it("writes every other slug with a-z, 0-9 and single inner hyphens", () => {
		const slugs = pages.flatMap((page) => slugsOf(page)).filter((slug) => slug !== "");

		expect(slugs.filter((slug) => !SLUG.test(slug))).toEqual([]);
	});
});
