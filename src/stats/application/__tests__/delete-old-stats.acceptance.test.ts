import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import type { DailyTotals, HourlyTotals } from "../../domain/hit-totals";
import { InMemoryHitTotalsRepository } from "../../infrastructure/__testing__/in-memory-hit-totals-repository";
import { DeleteOldStats } from "../delete-old-stats";

const EMPTY = {
	country: {},
	region: {},
	language: {},
	device: {},
	browser: {},
	os: {},
	inApp: {},
	referrer: {},
	utmSource: {},
	utmMedium: {},
	utmCampaign: {},
};

const hourly = (iso: string): HourlyTotals => ({
	accountId: "ane",
	shortLinkId: "a1",
	hourMs: Date.parse(iso),
	kind: "all",
	hits: 1,
	breakdowns: EMPTY,
});
const daily = (iso: string): DailyTotals => ({
	accountId: "ane",
	shortLinkId: "a1",
	dayMs: Date.parse(iso),
	kind: "all",
	hits: 1,
	visitors: 1,
});

describe("deleteOldStats", () => {
	it("deletes totals older than 25 months and keeps the newer ones", async () => {
		// 25 months before 2029-02-10 is 2026-12-10.
		const totals = new InMemoryHitTotalsRepository();
		await totals.replaceHourly([
			hourly("2026-12-10T09:00:00Z"),
			hourly("2026-12-10T12:00:00Z"),
			hourly("2027-06-01T00:00:00Z"),
		]);
		await totals.replaceDaily([daily("2026-12-09T00:00:00Z"), daily("2026-12-11T00:00:00Z")]);
		const run = new DeleteOldStats(
			totals,
			new FixedClock(new Date("2029-01-10T12:00:00Z")),
			new InMemoryLogger(),
		);

		expect(await run.execute()).toStrictEqual({ status: "deleted" });

		expect(
			[...totals.hourly.values()].map((row) => new Date(row.hourMs).toISOString()),
		).toStrictEqual(["2026-12-10T12:00:00.000Z", "2027-06-01T00:00:00.000Z"]);
		expect(
			[...totals.daily.values()].map((row) => new Date(row.dayMs).toISOString()),
		).toStrictEqual(["2026-12-11T00:00:00.000Z"]);
	});
});
