import { assert, describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { HOUR_MS, OTHER_VALUE } from "../../domain/hit-totals";
import { InMemoryHitTotalsRepository } from "../../infrastructure/__testing__/in-memory-hit-totals-repository";
import {
	InMemoryHitTotalsSource,
	type StoredHit,
} from "../../infrastructure/__testing__/in-memory-hit-totals-source";
import { InMemoryLinkOwners } from "../../infrastructure/__testing__/in-memory-link-owners";
import { RollUpHits } from "../roll-up-hits";

const LINK = "link-1";
const ANE = "account-ane";
const at = (iso: string) => Date.parse(iso);

function setup(now: string) {
	const source = new InMemoryHitTotalsSource();
	const totals = new InMemoryHitTotalsRepository();
	const owners = new InMemoryLinkOwners();
	owners.owners.set(LINK, ANE);
	const clock = new FixedClock(new Date(now));
	const logger = new InMemoryLogger();
	return {
		source,
		totals,
		owners,
		clock,
		logger,
		roll: new RollUpHits(source, totals, owners, clock, logger),
	};
}

const hit = (time: string, extra: Partial<StoredHit> = {}): StoredHit => ({
	shortLinkId: LINK,
	at: at(time),
	kind: "click",
	...extra,
});

describe("rollUpHits", () => {
	it("totals hits per hour and kind, with an `all` row, and the owner's account", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:30:00Z");
		source.add(
			hit("2027-01-10T10:05:00Z", { values: { country: "ES" } }),
			hit("2027-01-10T10:50:00Z", { values: { country: "FR" } }),
			hit("2027-01-10T10:55:00Z", { kind: "qr", values: { country: "ES" } }),
		);
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));

		await roll.execute();

		const hour = at("2027-01-10T10:00:00Z");
		const all = totals.hourly.get(`${LINK}|${hour}|all`);
		expect(all?.hits).toBe(3);
		expect(all?.accountId).toBe(ANE);
		expect(all?.breakdowns.country).toStrictEqual({ ES: 2, FR: 1 });
		expect(totals.hourly.get(`${LINK}|${hour}|click`)?.hits).toBe(2);
		expect(totals.hourly.get(`${LINK}|${hour}|qr`)?.hits).toBe(1);
	});

	it("gives the same totals when it runs twice", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:30:00Z");
		source.add(hit("2027-01-10T11:05:00Z", { visitor: "v1" }));
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));

		await roll.execute();
		const first = [new Map(totals.hourly), new Map(totals.daily)];
		await roll.execute();

		expect(totals.hourly).toStrictEqual(first[0]);
		expect(totals.daily).toStrictEqual(first[1]);
	});

	it("leaves bots out of every total", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:30:00Z");
		source.add(hit("2027-01-10T11:05:00Z", { bot: true, visitor: "bot" }));
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));

		await roll.execute();

		expect(totals.hourly.size).toBe(0);
		expect(totals.daily.size).toBe(0);
	});

	it("counts a visitor who clicks and scans on one day once for the link", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:30:00Z");
		source.add(
			hit("2027-01-10T08:00:00Z", { visitor: "v1" }),
			hit("2027-01-10T09:00:00Z", { kind: "qr", visitor: "v1" }),
			hit("2027-01-10T09:30:00Z", { visitor: "v2" }),
			hit("2027-01-10T09:40:00Z"),
		);
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));

		await roll.execute();

		const day = at("2027-01-10T00:00:00Z");
		expect(totals.daily.get(`${LINK}|${day}|all`)).toMatchObject({ hits: 4, visitors: 2 });
		expect(totals.daily.get(`${LINK}|${day}|click`)).toMatchObject({ hits: 3, visitors: 2 });
		expect(totals.daily.get(`${LINK}|${day}|qr`)).toMatchObject({ hits: 1, visitors: 1 });
	});

	it("starts three hours before where the last run ended, on the hour", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:30:00Z");
		source.add(hit("2027-01-10T08:59:00Z"), hit("2027-01-10T09:00:00Z"));
		await totals.saveRolledUpTo(at("2027-01-10T12:20:00Z"));

		await roll.execute();

		expect(totals.hourly.has(`${LINK}|${at("2027-01-10T08:00:00Z")}|all`)).toBe(false);
		expect(totals.hourly.get(`${LINK}|${at("2027-01-10T09:00:00Z")}|all`)?.hits).toBe(1);
		expect(await totals.rolledUpTo()).toBe(at("2027-01-10T12:30:00Z"));
	});

	it("covers at most a day, so the runs after a pause catch up", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:00:00Z");
		source.add(hit("2027-01-05T10:00:00Z"), hit("2027-01-07T10:00:00Z"));
		await totals.saveRolledUpTo(at("2027-01-05T03:00:00Z"));

		await roll.execute();
		expect(await totals.rolledUpTo()).toBe(at("2027-01-06T00:00:00Z"));
		expect(totals.hourly.size).toBe(2);
		for (let run = 0; run < 3; run += 1) {
			// oxlint-disable-next-line no-await-in-loop -- runs one after the other
			await roll.execute();
		}

		expect(totals.hourly.get(`${LINK}|${at("2027-01-07T10:00:00Z")}|all`)?.hits).toBe(1);
		expect(await totals.rolledUpTo()).toBeGreaterThan(at("2027-01-07T10:00:00Z"));
	});

	it("starts the first run at the first whole UTC day Analytics Engine still holds", async () => {
		const { source, totals, roll } = setup("2027-04-10T12:00:00Z");
		source.add(hit("2027-01-10T23:00:00Z"), hit("2027-01-11T00:30:00Z"));

		await roll.execute();

		expect(await totals.rolledUpTo()).toBe(at("2027-01-12T00:00:00Z"));
		expect(totals.hourly.has(`${LINK}|${at("2027-01-10T23:00:00Z")}|all`)).toBe(false);
		expect(totals.hourly.get(`${LINK}|${at("2027-01-11T00:00:00Z")}|all`)?.hits).toBe(1);
	});

	it("changes nothing when reading fails, and the next run covers the same time", async () => {
		const { source, totals, roll, logger } = setup("2027-01-10T12:30:00Z");
		source.add(hit("2027-01-10T11:05:00Z"));
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));
		source.failure = new Error("binding down");

		await expect(roll.execute()).rejects.toThrow("binding down");
		expect(totals.hourly.size).toBe(0);
		expect(await totals.rolledUpTo()).toBe(at("2027-01-10T12:00:00Z"));
		expect(logger.entries[0]).toMatchObject({ outcome: "error" });

		source.failure = undefined;
		await roll.execute();

		expect(totals.hourly.get(`${LINK}|${at("2027-01-10T11:00:00Z")}|all`)?.hits).toBe(1);
	});

	it("leaves out the hits of a link that no longer exists", async () => {
		const { source, totals, owners, roll } = setup("2027-01-10T12:30:00Z");
		owners.owners.delete(LINK);
		source.add(hit("2027-01-10T11:05:00Z", { visitor: "v1" }));
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));

		await roll.execute();

		expect(totals.hourly.size).toBe(0);
		expect(totals.daily.size).toBe(0);
	});

	it("counts a touched day again over the whole day, never over the part the run covers", async () => {
		const { source, totals, clock, roll } = setup("2027-01-10T01:00:00Z");
		source.add(
			hit("2027-01-09T23:30:00Z", { visitor: "v1" }),
			hit("2027-01-10T00:10:00Z", { visitor: "v2" }),
			hit("2027-01-10T00:40:00Z", { visitor: "v1" }),
		);
		await totals.saveRolledUpTo(at("2027-01-10T00:00:00Z"));

		await roll.execute();

		// The run covers from 21:00 on the 9th, and both days are counted whole.
		expect(totals.daily.get(`${LINK}|${at("2027-01-09T00:00:00Z")}|all`)).toMatchObject({
			hits: 1,
			visitors: 1,
		});
		expect(totals.daily.get(`${LINK}|${at("2027-01-10T00:00:00Z")}|all`)).toMatchObject({
			hits: 2,
			visitors: 2,
		});

		// A later run that starts mid-day still gives the whole day's visitors.
		source.add(hit("2027-01-10T05:00:00Z", { visitor: "v3" }));
		clock.advance(5 * HOUR_MS);
		await totals.saveRolledUpTo(at("2027-01-10T05:30:00Z"));
		await roll.execute();

		expect(totals.daily.get(`${LINK}|${at("2027-01-10T00:00:00Z")}|all`)).toMatchObject({
			hits: 3,
			visitors: 3,
		});
	});

	it("keeps the 100 commonest values of a breakdown and adds the rest up as Other", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:30:00Z");
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));
		for (let index = 0; index < 120; index += 1) {
			source.add(
				hit("2027-01-10T11:05:00Z", {
					values: { utmCampaign: `c${String(index).padStart(3, "0")}` },
				}),
			);
		}
		source.add(hit("2027-01-10T11:06:00Z", { values: { utmCampaign: "c000" } }));

		await roll.execute();

		const row = totals.hourly.get(`${LINK}|${at("2027-01-10T11:00:00Z")}|all`);
		assert(row);
		expect(Object.keys(row.breakdowns.utmCampaign)).toHaveLength(101);
		expect(row.breakdowns.utmCampaign).toMatchObject({ c000: 2, [OTHER_VALUE]: 20 });
		expect(row.hits).toBe(121);
	});

	it("keeps a campaign named __proto__ in the breakdown like any other value", async () => {
		const { source, totals, roll } = setup("2027-01-10T12:30:00Z");
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));
		source.add(hit("2027-01-10T11:05:00Z", { values: { utmCampaign: "__proto__" } }));

		await roll.execute();

		const row = totals.hourly.get(`${LINK}|${at("2027-01-10T11:00:00Z")}|all`);
		assert(row);
		expect(Object.keys(row.breakdowns.utmCampaign)).toStrictEqual(["__proto__"]);
	});

	it("logs the outcome and how many hourly rows it wrote", async () => {
		const { source, totals, roll, logger } = setup("2027-01-10T12:30:00Z");
		source.add(hit("2027-01-10T11:05:00Z"));
		await totals.saveRolledUpTo(at("2027-01-10T12:00:00Z"));

		await roll.execute();

		expect(logger.entries).toStrictEqual([
			{ event: "stats.roll_up_hits", outcome: "rolled-up", durationMs: 0, count: 2 },
		]);
	});
});
