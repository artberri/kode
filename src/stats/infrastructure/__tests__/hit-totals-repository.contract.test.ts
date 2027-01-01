import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { DailyTotals, HourlyTotals } from "../../domain/hit-totals";
import {
	HIT_TOTALS_BACKENDS,
	type HitTotalsStore,
	type OpenHitTotalsBackend,
} from "../__testing__/hit-totals-repository-backends";

const HOUR = Date.parse("2027-01-10T10:00:00Z");
const DAY = Date.parse("2027-01-10T00:00:00Z");

function hourly(overrides: Partial<HourlyTotals> = {}): HourlyTotals {
	return {
		accountId: "ane",
		shortLinkId: "link-1",
		hourMs: HOUR,
		kind: "click",
		hits: 3,
		breakdowns: {
			country: { ES: 2, FR: 1 },
			region: {},
			language: { eu: 3 },
			device: {},
			browser: {},
			os: {},
			inApp: {},
			referrer: { "example.com": 3 },
			utmSource: {},
			utmMedium: {},
			utmCampaign: { "*other*": 1 },
		},
		...overrides,
	};
}

function daily(overrides: Partial<DailyTotals> = {}): DailyTotals {
	return {
		accountId: "ane",
		shortLinkId: "link-1",
		dayMs: DAY,
		kind: "all",
		hits: 5,
		visitors: 2,
		...overrides,
	};
}

describe.each(HIT_TOTALS_BACKENDS)("HitTotalsRepository, $name", (backend) => {
	let open: OpenHitTotalsBackend;
	let store: HitTotalsStore;

	beforeAll(async () => {
		open = await backend.open();
	});

	afterAll(async () => {
		await open.dispose();
	});

	beforeEach(async () => {
		store = await open.empty();
	});

	it("reads hourly rows back whole", async () => {
		await store.repository.replaceHourly([hourly(), hourly({ kind: "all", hits: 4 })]);

		expect(await store.hourly()).toStrictEqual([hourly({ kind: "all", hits: 4 }), hourly()]);
	});

	it("replaces the row of a link, hour and kind instead of adding another", async () => {
		await store.repository.replaceHourly([hourly()]);
		await store.repository.replaceHourly([hourly({ hits: 9 })]);
		await store.repository.replaceHourly([hourly({ hits: 9 })]);

		expect(await store.hourly()).toStrictEqual([hourly({ hits: 9 })]);
	});

	it("keeps rows of another hour, link or kind apart", async () => {
		await store.repository.replaceHourly([
			hourly(),
			hourly({ hourMs: HOUR + 3_600_000 }),
			hourly({ shortLinkId: "link-2" }),
			hourly({ kind: "qr" }),
		]);

		expect(await store.hourly()).toHaveLength(4);
	});

	it("replaces daily rows the same way", async () => {
		await store.repository.replaceDaily([daily(), daily({ kind: "qr", visitors: 1 })]);
		await store.repository.replaceDaily([daily({ visitors: 7 })]);

		expect(await store.daily()).toStrictEqual([
			daily({ visitors: 7 }),
			daily({ kind: "qr", visitors: 1 }),
		]);
	});

	it("writes more rows than a statement takes", async () => {
		const rows = Array.from({ length: 45 }, (_, index) =>
			hourly({ hourMs: HOUR + index * 3_600_000 }),
		);

		await store.repository.replaceHourly(rows);

		expect(await store.hourly()).toHaveLength(45);
	});

	it("remembers where the last run ended", async () => {
		expect(await store.repository.rolledUpTo()).toBeUndefined();

		await store.repository.saveRolledUpTo(HOUR);
		await store.repository.saveRolledUpTo(HOUR + 1000);

		expect(await store.repository.rolledUpTo()).toBe(HOUR + 1000);
	});

	it("deletes the totals of some links, hourly and daily, and no other link's", async () => {
		await store.repository.replaceHourly([hourly(), hourly({ shortLinkId: "link-2" })]);
		await store.repository.replaceDaily([daily(), daily({ shortLinkId: "link-2" })]);

		await store.repository.deleteByShortLinks(["link-1"]);
		await store.repository.deleteByShortLinks(["link-1"]);

		expect((await store.hourly()).map((row) => row.shortLinkId)).toStrictEqual(["link-2"]);
		expect((await store.daily()).map((row) => row.shortLinkId)).toStrictEqual(["link-2"]);
	});

	it("deletes the totals of an account's links", async () => {
		await store.repository.replaceHourly([
			hourly(),
			hourly({ shortLinkId: "link-2", accountId: "jon" }),
		]);
		await store.repository.replaceDaily([
			daily(),
			daily({ shortLinkId: "link-2", accountId: "jon" }),
		]);

		await store.repository.deleteByAccount("ane");

		expect((await store.hourly()).map((row) => row.accountId)).toStrictEqual(["jon"]);
		expect((await store.daily()).map((row) => row.accountId)).toStrictEqual(["jon"]);
	});

	it("deletes the totals of buckets before a time and keeps the others", async () => {
		await store.repository.replaceHourly([hourly(), hourly({ hourMs: HOUR + 3_600_000 })]);
		await store.repository.replaceDaily([daily(), daily({ dayMs: DAY + 86_400_000 })]);

		await store.repository.deleteOlderThan(HOUR + 3_600_000);

		expect((await store.hourly()).map((row) => row.hourMs)).toStrictEqual([HOUR + 3_600_000]);
		expect((await store.daily()).map((row) => row.dayMs)).toStrictEqual([DAY + 86_400_000]);
	});

	it("lists the links with totals in order, after a given one, without repeats", async () => {
		await store.repository.replaceHourly([
			hourly({ shortLinkId: "b" }),
			hourly({ shortLinkId: "b", kind: "all" }),
			hourly({ shortLinkId: "a" }),
		]);
		await store.repository.replaceDaily([daily({ shortLinkId: "c" })]);

		expect(await store.repository.shortLinkIdsAfter(undefined, 10)).toStrictEqual([
			"a",
			"b",
			"c",
		]);
		expect(await store.repository.shortLinkIdsAfter("a", 1)).toStrictEqual(["b"]);
		expect(await store.repository.shortLinkIdsAfter("c", 10)).toStrictEqual([]);
	});

	it("remembers the last link the clean-up checked, and forgets it on request", async () => {
		await store.repository.saveRolledUpTo(HOUR);
		expect(await store.repository.lastCheckedLinkId()).toBeUndefined();

		await store.repository.saveLastCheckedLinkId("link-5");
		expect(await store.repository.lastCheckedLinkId()).toBe("link-5");
		expect(await store.repository.rolledUpTo()).toBe(HOUR);

		await store.repository.saveLastCheckedLinkId();
		expect(await store.repository.lastCheckedLinkId()).toBeUndefined();
	});
});
