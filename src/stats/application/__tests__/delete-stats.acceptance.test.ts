import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import type { DailyTotals, HourlyTotals } from "../../domain/hit-totals";
import { InMemoryHitTotalsRepository } from "../../infrastructure/__testing__/in-memory-hit-totals-repository";
import { DeleteAccountStats } from "../delete-account-stats";
import { DeleteLinkStats } from "../delete-link-stats";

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
const HOUR = Date.parse("2027-01-10T10:00:00Z");
const DAY = Date.parse("2027-01-10T00:00:00Z");

const hourly = (shortLinkId: string, accountId: string): HourlyTotals => ({
	accountId,
	shortLinkId,
	hourMs: HOUR,
	kind: "all",
	hits: 1,
	breakdowns: EMPTY,
});
const daily = (shortLinkId: string, accountId: string): DailyTotals => ({
	accountId,
	shortLinkId,
	dayMs: DAY,
	kind: "all",
	hits: 1,
	visitors: 1,
});

async function setup() {
	const totals = new InMemoryHitTotalsRepository();
	await totals.replaceHourly([hourly("a1", "ane"), hourly("a2", "ane"), hourly("j1", "jon")]);
	await totals.replaceDaily([daily("a1", "ane"), daily("a2", "ane"), daily("j1", "jon")]);
	const clock = new FixedClock(new Date("2027-01-10T12:00:00Z"));
	const logger = new InMemoryLogger();
	return {
		totals,
		deleteLink: new DeleteLinkStats(totals, clock, logger),
		deleteAccount: new DeleteAccountStats(totals, clock, logger),
	};
}

const linksOf = (totals: InMemoryHitTotalsRepository) => [
	...new Set([...totals.hourly.values(), ...totals.daily.values()].map((row) => row.shortLinkId)),
];

describe("deleteLinkStats", () => {
	it("deletes the hourly and daily totals of the link and no other link's", async () => {
		const { totals, deleteLink } = await setup();

		expect(await deleteLink.execute("a1")).toStrictEqual({ status: "deleted" });

		expect(linksOf(totals).toSorted()).toStrictEqual(["a2", "j1"]);
	});

	it("is safe to run twice", async () => {
		const { totals, deleteLink } = await setup();
		await deleteLink.execute("a1");

		await deleteLink.execute("a1");

		expect(linksOf(totals)).toHaveLength(2);
	});
});

describe("deleteAccountStats", () => {
	it("deletes the totals of every link of the account and no other account's", async () => {
		const { totals, deleteAccount } = await setup();

		expect(await deleteAccount.execute("ane")).toStrictEqual({ status: "deleted" });

		expect(linksOf(totals)).toStrictEqual(["j1"]);
	});

	it("is safe to run twice", async () => {
		const { totals, deleteAccount } = await setup();
		await deleteAccount.execute("ane");

		await deleteAccount.execute("ane");

		expect(linksOf(totals)).toStrictEqual(["j1"]);
	});
});
