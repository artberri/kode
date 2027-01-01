import { describe, expect, it } from "vitest";

import { retentionLimit } from "../hit-totals";

const limit = (iso: string) => new Date(retentionLimit(Date.parse(iso))).toISOString();

describe("retentionLimit", () => {
	it("goes back 25 calendar months", () => {
		expect(limit("2029-01-10T12:00:00Z")).toBe("2026-12-10T12:00:00.000Z");
	});

	it("stays in the target month when it is shorter than the current one", () => {
		expect(limit("2029-03-31T12:00:00Z")).toBe("2027-02-28T12:00:00.000Z");
		expect(limit("2029-05-31T00:00:00Z")).toBe("2027-04-30T00:00:00.000Z");
	});

	it("keeps a leap day's neighbour right", () => {
		expect(limit("2030-03-31T00:00:00Z")).toBe("2028-02-29T00:00:00.000Z");
	});
});
