import type { DailyCount, HitGroup } from "../domain/hit-totals";

/** A span of time, `[fromMs, toMs)`, as Unix milliseconds. */
export interface TimeRange {
	readonly fromMs: number;
	readonly toMs: number;
}

/**
 * Where the recorded hits are read from. Bots are in no answer. It throws when it can't read, and
 * then the run changes nothing.
 */
export abstract class HitTotalsSource {
	/** The hits in the range, grouped by link, hour, kind and the value of every breakdown field. */
	abstract hitGroups(range: TimeRange): Promise<readonly HitGroup[]>;
	/** Per link, UTC day and kind, and for all kinds (`all`), the hits and distinct visitors. */
	abstract dailyCounts(range: TimeRange): Promise<readonly DailyCount[]>;
}
