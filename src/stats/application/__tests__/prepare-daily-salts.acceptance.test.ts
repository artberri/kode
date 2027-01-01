import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { InMemoryDailySaltStore } from "../../infrastructure/__testing__/in-memory-daily-salt-store";
import { PrepareDailySalts } from "../prepare-daily-salts";

function setup(now = "2027-01-01T03:00:00Z") {
	const salts = new InMemoryDailySaltStore();
	const logger = new InMemoryLogger();
	const clock = new FixedClock(new Date(now));
	return { salts, logger, clock, prepare: new PrepareDailySalts(salts, clock, logger) };
}

describe("prepareDailySalts", () => {
	it("makes the salts of today and tomorrow, each expiring at the end of its UTC day", async () => {
		const { salts, prepare } = setup();

		const result = await prepare.execute();

		expect(result).toStrictEqual({ status: "prepared", created: 2 });
		expect([...salts.salts.keys()]).toStrictEqual(["2027-01-01", "2027-01-02"]);
		expect(salts.salts.get("2027-01-01")?.expiration).toBe(
			Date.parse("2027-01-02T00:00:00Z") / 1000,
		);
		expect(salts.salts.get("2027-01-02")?.expiration).toBe(
			Date.parse("2027-01-03T00:00:00Z") / 1000,
		);
	});

	it("never replaces a salt that exists, and makes only the missing one", async () => {
		const { salts, clock, prepare } = setup();
		await prepare.execute();
		const before = salts.salts.get("2027-01-02")?.value;

		const again = await prepare.execute();
		clock.advance(24 * 60 * 60 * 1000);
		const nextNight = await prepare.execute();

		expect(again.created).toBe(0);
		expect(salts.salts.get("2027-01-02")?.value).toBe(before);
		expect(nextNight.created).toBe(1);
		expect([...salts.salts.keys()]).toStrictEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
	});

	it("rolls over the end of a month and a year", async () => {
		const { salts, prepare } = setup("2027-12-31T03:00:00Z");

		await prepare.execute();

		expect([...salts.salts.keys()]).toStrictEqual(["2027-12-31", "2028-01-01"]);
	});

	it("logs the outcome only", async () => {
		const { logger, prepare } = setup();

		await prepare.execute();

		expect(logger.entries).toStrictEqual([
			{ event: "stats.prepare_daily_salts", outcome: "prepared", durationMs: 0 },
		]);
	});
});
