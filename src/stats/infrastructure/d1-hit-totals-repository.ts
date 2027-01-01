import type { Clock } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";

import type { HitTotalsRepository } from "../application/hit-totals-repository";
import {
	BREAKDOWN_FIELDS,
	type BreakdownField,
	type DailyTotals,
	type HourlyTotals,
} from "../domain/hit-totals";
import {
	deleteDailyByAccount,
	deleteDailyByLinks,
	deleteDailyOlderThan,
	deleteHourlyByAccount,
	deleteHourlyByLinks,
	deleteHourlyOlderThan,
	findRollUp,
	findStatsLinkIdsAfter,
	replaceDailyTotals,
	replaceHourlyTotals,
	saveLastCheckedLinkId,
	saveRollUpTime,
} from "./queries";

/** Rows to a statement: D1 takes SQL of at most 100 KB, and a busy hour's breakdowns are big. */
const ROWS_PER_STATEMENT = 20;

/** The column of each breakdown field. */
const COLUMNS: Readonly<Record<BreakdownField, string>> = {
	country: "country",
	region: "region",
	language: "language",
	device: "device",
	browser: "browser",
	os: "os",
	inApp: "in_app",
	referrer: "referrer",
	utmSource: "utm_source",
	utmMedium: "utm_medium",
	utmCampaign: "utm_campaign",
};

function chunks<Item>(items: readonly Item[]): Item[][] {
	const result: Item[][] = [];
	for (let start = 0; start < items.length; start += ROWS_PER_STATEMENT) {
		result.push(items.slice(start, start + ROWS_PER_STATEMENT));
	}
	return result;
}

/**
 * Hit totals in D1's `stats_hourly` and `stats_daily`, through the slice's Reylo queries
 * (docs/decisions/0028-reylo-d1.md): each row is written over the one of its link, bucket and kind,
 * so writing a run twice changes nothing.
 */
export class D1HitTotalsRepository implements HitTotalsRepository {
	readonly #db: D1Database;
	readonly #clock: Clock;

	constructor(database: D1Database, clock: Clock) {
		this.#db = database;
		this.#clock = clock;
	}

	async replaceHourly(rows: readonly HourlyTotals[]): Promise<void> {
		const now = this.#clock.now().getTime();
		for (const chunk of chunks(rows)) {
			// oxlint-disable-next-line no-await-in-loop -- one statement at a time
			await replaceHourlyTotals.run(this.#db, {
				rows: JSON.stringify(
					chunk.map((row) =>
						Object.assign(
							{
								id: uuidv7(now),
								account_id: row.accountId,
								short_link_id: row.shortLinkId,
								hour_ms: row.hourMs,
								kind: row.kind,
								hits: row.hits,
							},
							Object.fromEntries(
								BREAKDOWN_FIELDS.map((field) => [
									COLUMNS[field],
									JSON.stringify(row.breakdowns[field]),
								]),
							),
						),
					),
				),
				now,
				now_updated: now,
			});
		}
	}

	async replaceDaily(rows: readonly DailyTotals[]): Promise<void> {
		const now = this.#clock.now().getTime();
		for (const chunk of chunks(rows)) {
			// oxlint-disable-next-line no-await-in-loop -- one statement at a time
			await replaceDailyTotals.run(this.#db, {
				rows: JSON.stringify(
					chunk.map((row) => ({
						id: uuidv7(now),
						account_id: row.accountId,
						short_link_id: row.shortLinkId,
						day_ms: row.dayMs,
						kind: row.kind,
						hits: row.hits,
						visitors: row.visitors,
					})),
				),
				now,
				now_updated: now,
			});
		}
	}

	async rolledUpTo(): Promise<number | undefined> {
		const row = await findRollUp.run(this.#db, {});
		return row === null ? undefined : row.up_to_ms;
	}

	async saveRolledUpTo(upToMs: number): Promise<void> {
		const now = this.#clock.now().getTime();
		await saveRollUpTime.run(this.#db, { up_to_ms: upToMs, created_at: now, updated_at: now });
	}

	async deleteByShortLinks(shortLinkIds: readonly string[]): Promise<void> {
		if (shortLinkIds.length === 0) {
			return;
		}
		const ids = JSON.stringify(shortLinkIds);
		await deleteHourlyByLinks.run(this.#db, { ids });
		await deleteDailyByLinks.run(this.#db, { ids });
	}

	async deleteByAccount(accountId: string): Promise<void> {
		await deleteHourlyByAccount.run(this.#db, { account_id: accountId });
		await deleteDailyByAccount.run(this.#db, { account_id: accountId });
	}

	async deleteOlderThan(beforeMs: number): Promise<void> {
		await deleteHourlyOlderThan.run(this.#db, { before: beforeMs });
		await deleteDailyOlderThan.run(this.#db, { before: beforeMs });
	}

	async shortLinkIdsAfter(
		afterId: string | undefined,
		limit: number,
	): Promise<readonly string[]> {
		const rows = await findStatsLinkIdsAfter.run(this.#db, { after: afterId ?? "", limit });
		return rows.map((row) => row.short_link_id);
	}

	async lastCheckedLinkId(): Promise<string | undefined> {
		const row = await findRollUp.run(this.#db, {});
		return row?.last_checked_link_id ?? undefined;
	}

	async saveLastCheckedLinkId(shortLinkId?: string): Promise<void> {
		await saveLastCheckedLinkId.run(this.#db, {
			last_checked_link_id: shortLinkId ?? "",
			updated_at: this.#clock.now().getTime(),
		});
	}
}
