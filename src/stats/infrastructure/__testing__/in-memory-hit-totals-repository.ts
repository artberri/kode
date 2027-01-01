import type { HitTotalsRepository } from "../../application/hit-totals-repository";
import type { DailyTotals, HourlyTotals } from "../../domain/hit-totals";

/** The totals kept in memory, a row to each link, bucket and kind, as the unique indexes make it. */
export class InMemoryHitTotalsRepository implements HitTotalsRepository {
	readonly hourly = new Map<string, HourlyTotals>();
	readonly daily = new Map<string, DailyTotals>();
	#upTo: number | undefined;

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
}
