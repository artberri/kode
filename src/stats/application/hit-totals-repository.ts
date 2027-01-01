import type { DailyTotals, HourlyTotals } from "../domain/hit-totals";

/** Where the totals are kept, and the time up to which hits are totalled. */
export abstract class HitTotalsRepository {
	/** Writes each row, replacing the one of its link, bucket and kind. Writing twice changes nothing. */
	abstract replaceHourly(rows: readonly HourlyTotals[]): Promise<void>;
	abstract replaceDaily(rows: readonly DailyTotals[]): Promise<void>;
	/** The time up to which the last run that worked totalled hits; `undefined` before the first. */
	abstract rolledUpTo(): Promise<number | undefined>;
	abstract saveRolledUpTo(upToMs: number): Promise<void>;
}
