import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { InMemoryHitTotalsRepository } from "../../infrastructure/__testing__/in-memory-hit-totals-repository";
import { InMemoryLinkOwners } from "../../infrastructure/__testing__/in-memory-link-owners";
import { DeleteOrphanedStats } from "../delete-orphaned-stats";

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

/** Links l1 to l6 have totals; only the odd ones still exist. */
async function setup() {
	const totals = new InMemoryHitTotalsRepository();
	const owners = new InMemoryLinkOwners();
	for (const n of [1, 2, 3, 4, 5, 6]) {
		// oxlint-disable-next-line no-await-in-loop -- written one after the other
		await totals.replaceHourly([
			{
				accountId: "ane",
				shortLinkId: `l${n}`,
				hourMs: HOUR,
				kind: "all",
				hits: 1,
				breakdowns: EMPTY,
			},
		]);
		if (n % 2 === 1) {
			owners.owners.set(`l${n}`, "ane");
		}
	}
	const run = new DeleteOrphanedStats(
		totals,
		owners,
		new FixedClock(new Date("2027-01-11T03:00:00Z")),
		new InMemoryLogger(),
	);
	const left = () => [...totals.hourly.values()].map((row) => row.shortLinkId).toSorted();
	return { run, left };
}

describe("deleteOrphanedStats", () => {
	it("deletes the totals of links that no longer exist and keeps the rest", async () => {
		const { run, left } = await setup();

		expect(await run.execute({ batchSize: 10, batches: 1 })).toStrictEqual({
			status: "checked",
			checked: 6,
			deleted: 3,
		});

		expect(left()).toStrictEqual(["l1", "l3", "l5"]);
	});

	it("checks at most its budget of batches and goes on the next night", async () => {
		const { run, left } = await setup();

		const first = await run.execute({ batchSize: 2, batches: 2 });
		expect(first).toStrictEqual({ status: "checked", checked: 4, deleted: 2 });
		expect(left()).toStrictEqual(["l1", "l3", "l5", "l6"]);

		const second = await run.execute({ batchSize: 2, batches: 2 });
		expect(second).toStrictEqual({ status: "checked", checked: 2, deleted: 1 });
		expect(left()).toStrictEqual(["l1", "l3", "l5"]);
	});

	it("starts again from the first link after the last", async () => {
		const { run } = await setup();
		await run.execute({ batchSize: 10, batches: 5 });

		expect(await run.execute({ batchSize: 10, batches: 5 })).toStrictEqual({
			status: "checked",
			checked: 3,
			deleted: 0,
		});
	});
});
