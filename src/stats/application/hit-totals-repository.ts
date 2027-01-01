import type { DailyTotals, HourlyTotals } from "../domain/hit-totals";

/** Where the totals are kept, and the time up to which hits are totalled. */
export abstract class HitTotalsRepository {
	/** Writes each row, replacing the one of its link, bucket and kind. Writing twice changes nothing. */
	abstract replaceHourly(rows: readonly HourlyTotals[]): Promise<void>;
	abstract replaceDaily(rows: readonly DailyTotals[]): Promise<void>;
	/** The time up to which the last run that worked totalled hits; `undefined` before the first. */
	abstract rolledUpTo(): Promise<number | undefined>;
	abstract saveRolledUpTo(upToMs: number): Promise<void>;

	/** Deletes every total of these links, hourly and daily. Safe to run twice. */
	abstract deleteByShortLinks(shortLinkIds: readonly string[]): Promise<void>;
	/** Deletes every total of the account's links. Safe to run twice. */
	abstract deleteByAccount(accountId: string): Promise<void>;
	/** Deletes the totals of buckets that began before this time. */
	abstract deleteOlderThan(beforeMs: number): Promise<void>;
	/** The ids of up to `limit` links with totals, in order, after this id (from the first when `undefined`). */
	abstract shortLinkIdsAfter(
		afterId: string | undefined,
		limit: number,
	): Promise<readonly string[]>;
	/** The last link id the clean-up checked; none to start again from the first. */
	abstract lastCheckedLinkId(): Promise<string | undefined>;
	abstract saveLastCheckedLinkId(shortLinkId?: string): Promise<void>;
}
