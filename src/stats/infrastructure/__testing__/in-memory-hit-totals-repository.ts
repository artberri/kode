import type { HitTotalsRepository } from "../../application/hit-totals-repository";
import type { DailyTotals, HourlyTotals } from "../../domain/hit-totals";

/** The totals kept in memory, a row to each link, bucket and kind, as the unique indexes make it. */
export class InMemoryHitTotalsRepository implements HitTotalsRepository {
	readonly hourly = new Map<string, HourlyTotals>();
	readonly daily = new Map<string, DailyTotals>();
	#upTo: number | undefined;
	#lastChecked: string | undefined;

	async replaceHourly(rows: readonly HourlyTotals[]): Promise<void> {
		for (const row of rows) {
			this.hourly.set(`${row.shortLinkId}|${row.hourMs}|${row.kind}`, row);
		}
		await Promise.resolve();
	}

	async replaceDaily(rows: readonly DailyTotals[]): Promise<void> {
		for (const row of rows) {
			this.daily.set(`${row.shortLinkId}|${row.dayMs}|${row.kind}`, row);
		}
		await Promise.resolve();
	}

	async rolledUpTo(): Promise<number | undefined> {
		return await Promise.resolve(this.#upTo);
	}

	async saveRolledUpTo(upToMs: number): Promise<void> {
		this.#upTo = upToMs;
		await Promise.resolve();
	}

	async deleteByShortLinks(shortLinkIds: readonly string[]): Promise<void> {
		this.#deleteWhere((row) => shortLinkIds.includes(row.shortLinkId));
		await Promise.resolve();
	}

	async deleteByAccount(accountId: string): Promise<void> {
		this.#deleteWhere((row) => row.accountId === accountId);
		await Promise.resolve();
	}

	async deleteOlderThan(beforeMs: number): Promise<void> {
		for (const [key, row] of this.hourly) {
			if (row.hourMs < beforeMs) {
				this.hourly.delete(key);
			}
		}
		for (const [key, row] of this.daily) {
			if (row.dayMs < beforeMs) {
				this.daily.delete(key);
			}
		}
		await Promise.resolve();
	}

	async shortLinkIdsAfter(
		afterId: string | undefined,
		limit: number,
	): Promise<readonly string[]> {
		const ids = new Set(
			[...this.hourly.values(), ...this.daily.values()].map(({ shortLinkId }) => shortLinkId),
		);
		return await Promise.resolve(
			[...ids]
				.filter((id) => afterId === undefined || id > afterId)
				.toSorted()
				.slice(0, limit),
		);
	}

	async lastCheckedLinkId(): Promise<string | undefined> {
		return await Promise.resolve(this.#lastChecked);
	}

	async saveLastCheckedLinkId(shortLinkId?: string): Promise<void> {
		this.#lastChecked = shortLinkId;
		await Promise.resolve();
	}

	#deleteWhere(matches: (row: { shortLinkId: string; accountId: string }) => boolean): void {
		for (const [key, row] of this.hourly) {
			if (matches(row)) {
				this.hourly.delete(key);
			}
		}
		for (const [key, row] of this.daily) {
			if (matches(row)) {
				this.daily.delete(key);
			}
		}
	}
}
