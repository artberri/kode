import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { nextDay, utcDayOf } from "../domain/daily-salt";
import type { DailySaltStore } from "./daily-salt-store";

export interface PrepareDailySaltsResult {
	readonly status: "prepared";
	readonly created: number;
}

/** Makes the salts of today and tomorrow when they are missing, so no visit finds the day without. */
export class PrepareDailySalts extends Command<void, PrepareDailySaltsResult> {
	protected readonly event = "stats.prepare_daily_salts";
	readonly #salts: DailySaltStore;
	readonly #clock: Clock;

	constructor(salts: DailySaltStore, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#salts = salts;
		this.#clock = clock;
	}

	protected async handle(): Promise<PrepareDailySaltsResult> {
		const today = utcDayOf(this.#clock.now());
		const outcomes = await Promise.all(
			[today, nextDay(today)].map(async (day) => await this.#salts.ensure(day)),
		);
		return {
			status: "prepared",
			created: outcomes.filter((outcome) => outcome === "created").length,
		};
	}
}
