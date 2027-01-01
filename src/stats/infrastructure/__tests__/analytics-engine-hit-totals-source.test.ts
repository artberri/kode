import { describe, expect, it } from "vitest";

import {
	type AnalyticsSql,
	AnalyticsEngineHitTotalsSource,
	DAILY_ALL_QUERY,
	DAILY_BY_KIND_QUERY,
	HOURLY_QUERY,
	dailyCountsFromRows,
	hitGroupsFromRows,
} from "../analytics-engine-hit-totals-source";

// Saved answers in the shape the binding documents: a `data` array of rows, 64-bit counts as strings.

describe("the Analytics Engine hit totals source", () => {
	it("turns the hourly answer into hit groups with millisecond hours", () => {
		const groups = hitGroupsFromRows([
			{
				link: "link-1",
				hour: 1_799_575_200,
				kind: "click",
				country: "ES",
				region: "",
				language: "eu",
				device: "mobile",
				browser: "Chrome",
				os: "Android",
				inApp: "",
				referrer: "example.com",
				utmSource: "",
				utmMedium: "",
				utmCampaign: "",
				hits: "12",
			},
		]);

		expect(groups).toStrictEqual([
			{
				shortLinkId: "link-1",
				hourMs: 1_799_575_200_000,
				kind: "click",
				values: {
					country: "ES",
					region: "",
					language: "eu",
					device: "mobile",
					browser: "Chrome",
					os: "Android",
					inApp: "",
					referrer: "example.com",
					utmSource: "",
					utmMedium: "",
					utmCampaign: "",
				},
				hits: 12,
			},
		]);
	});

	it("turns the two daily answers into counts per kind and for all kinds", () => {
		const counts = dailyCountsFromRows(
			[{ link: "link-1", day: "1799539200", kind: "qr", hits: "4", visitors: "3" }],
			[{ link: "link-1", day: "1799539200", hits: "9", visitors: "5" }],
		);

		expect(counts).toStrictEqual([
			{ shortLinkId: "link-1", dayMs: 1_799_539_200_000, kind: "qr", hits: 4, visitors: 3 },
			{ shortLinkId: "link-1", dayMs: 1_799_539_200_000, kind: "all", hits: 9, visitors: 5 },
		]);
	});

	it("refuses a count that is not a number", () => {
		expect(() =>
			dailyCountsFromRows([], [{ link: "l", day: 1, hits: "many", visitors: 1 }]),
		).toThrow("not a number");
	});

	it("leaves bots out in every query, and never weights by the sample interval", () => {
		for (const query of [HOURLY_QUERY, DAILY_ALL_QUERY]) {
			expect(query).toContain("double1 = 0");
			expect(query).not.toContain("_sample_interval");
		}
	});

	it("reads the dataset through the binding's name, with supported functions only", () => {
		for (const query of [HOURLY_QUERY, DAILY_BY_KIND_QUERY, DAILY_ALL_QUERY]) {
			expect(query).toContain("FROM events.analyticsEngine.kode_hits ");
			expect(query).not.toContain("nullIf");
			expect(query).not.toMatch(/\b(max|min)\(/iu);
			expect(query).not.toContain("toDateTime");
			expect(query).toContain("timestamp >= $from AND timestamp < $to");
		}
	});

	it("leaves an empty visitor out of the visitors", () => {
		expect(DAILY_ALL_QUERY).toContain(
			"count(DISTINCT blob13) - if(countIf(isEmpty(blob13)) > 0, 1, 0) AS visitors",
		);
	});

	it("asks for the range as ISO times, and passes a failure on", async () => {
		const asked: unknown[] = [];
		const sql: AnalyticsSql = {
			query: async (request) => {
				asked.push(request.params);
				return await Promise.resolve({ data: [] });
			},
		};
		const source = new AnalyticsEngineHitTotalsSource(sql);

		await source.hitGroups({ fromMs: 3_000, toMs: 9_000 });

		expect(asked).toStrictEqual([
			{ from: "1970-01-01T00:00:03.000Z", to: "1970-01-01T00:00:09.000Z" },
		]);
		const failing = new AnalyticsEngineHitTotalsSource({
			query: async () => await Promise.reject(new Error("down")),
		});
		await expect(failing.hitGroups({ fromMs: 0, toMs: 1 })).rejects.toThrow("down");
	});
});
