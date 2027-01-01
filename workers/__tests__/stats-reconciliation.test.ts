import { ContainerBuilder } from "diod";
import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";
import { DeleteOrphanedStats } from "@/stats/application/delete-orphaned-stats";
import { InMemoryHitTotalsRepository } from "@/stats/infrastructure/__testing__/in-memory-hit-totals-repository";
import { InMemoryLinkOwners } from "@/stats/infrastructure/__testing__/in-memory-link-owners";

import { reconcileStats, STATS_RECONCILIATION } from "../stats-reconciliation";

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

/** More links with totals than a night's budget checks, all of them gone. */
async function setup() {
	const totals = new InMemoryHitTotalsRepository();
	const owners = new InMemoryLinkOwners();
	const total = STATS_RECONCILIATION.batchSize * STATS_RECONCILIATION.batches + 50;
	await totals.replaceHourly(
		Array.from({ length: total }, (_, index) => ({
			accountId: "gone",
			shortLinkId: `link-${String(index).padStart(5, "0")}`,
			hourMs: Date.parse("2027-01-10T10:00:00Z"),
			kind: "all" as const,
			hits: 1,
			breakdowns: EMPTY,
		})),
	);
	const builder = new ContainerBuilder();
	builder
		.register(DeleteOrphanedStats)
		.useFactory(
			() =>
				new DeleteOrphanedStats(
					totals,
					owners,
					new FixedClock(new Date("2027-01-11T03:00:00Z")),
					new InMemoryLogger(),
				),
		);
	return { totals, container: builder.build({ autowire: false }), total };
}

describe("reconcileStats", () => {
	it("checks a night's budget of links and the next night goes on from where it stopped", async () => {
		const { totals, container, total } = await setup();
		const budget = STATS_RECONCILIATION.batchSize * STATS_RECONCILIATION.batches;

		expect(await reconcileStats(container)).toStrictEqual({
			status: "checked",
			checked: budget,
			deleted: budget,
		});
		expect(totals.hourly.size).toBe(total - budget);

		expect(await reconcileStats(container)).toStrictEqual({
			status: "checked",
			checked: total - budget,
			deleted: total - budget,
		});
		expect(totals.hourly.size).toBe(0);
	});
});
