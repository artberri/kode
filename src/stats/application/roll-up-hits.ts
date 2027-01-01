import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { dailyTotals, hourlyTotals, rollUpWindow } from "../domain/hit-totals";
import type { HitTotalsRepository } from "./hit-totals-repository";
import type { HitTotalsSource } from "./hit-totals-source";
import type { LinkOwners } from "./link-owners";

export interface RollUpHitsResult {
	readonly status: "rolled-up";
	/** The hourly rows written. */
	readonly count: number;
}

/**
 * Turns the hits since the last run into hourly and daily totals, replacing whole rows, so a
 * repeated or missed run leaves them right (docs/decisions/0007-analytics-engine-stats.md). A run
 * covers at most a day of hits; the days it touches are counted again over the whole day, never
 * over the part it covers. When reading fails nothing changes and the next run covers the same time.
 */
export class RollUpHits extends Command<void, RollUpHitsResult> {
	protected readonly event = "stats.roll_up_hits";
	readonly #source: HitTotalsSource;
	readonly #totals: HitTotalsRepository;
	readonly #owners: LinkOwners;

	constructor(
		source: HitTotalsSource,
		totals: HitTotalsRepository,
		owners: LinkOwners,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#source = source;
		this.#totals = totals;
		this.#owners = owners;
	}

	protected async handle(): Promise<RollUpHitsResult> {
		const window = rollUpWindow(this.clock.now().getTime(), await this.#totals.rolledUpTo());
		const [groups, counts] = await Promise.all([
			this.#source.hitGroups({ fromMs: window.fromMs, toMs: window.toMs }),
			this.#source.dailyCounts({ fromMs: window.dayFromMs, toMs: window.dayToMs }),
		]);
		const ids = new Set([...groups, ...counts].map(({ shortLinkId }) => shortLinkId));
		const owners = await this.#owners.ownersOf([...ids]);
		const hourly = hourlyTotals(groups, owners);
		await this.#totals.replaceHourly(hourly);
		await this.#totals.replaceDaily(dailyTotals(counts, owners));
		await this.#totals.saveRolledUpTo(window.toMs);
		return { status: "rolled-up", count: hourly.length };
	}
}
