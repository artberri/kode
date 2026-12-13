import { describe, expect, it } from "vitest";

import { basqueDate } from "../dates";

describe("basqueDate", () => {
	it("writes the day in figures, year first, as Basque does", () => {
		expect(basqueDate(new Date("2026-12-09T10:00:00.000Z"))).toBe("2026/12/09");
	});

	it("takes the day in the Basque Country, not in UTC", () => {
		expect(basqueDate(new Date("2026-12-31T23:30:00.000Z"))).toBe("2027/01/01");
	});
});
