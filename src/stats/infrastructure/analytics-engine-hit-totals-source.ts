import type { HitTotalsSource, TimeRange } from "../application/hit-totals-source";
import { HIT_BLOBS } from "../domain/hit";
import {
	BREAKDOWN_FIELDS,
	type BreakdownField,
	perField,
	type DailyCount,
	type HitGroup,
} from "../domain/hit-totals";

/** The Analytics SQL binding's `query`, as far as the source uses it. */
export interface AnalyticsSql {
	query(request: {
		readonly query: string;
		readonly params?: Readonly<Record<string, number | string>>;
	}): Promise<{ readonly data: readonly Readonly<Record<string, unknown>>[] }>;
}

/**
 * The dataset `HITS` writes to (wrangler.redirect.jsonc), as the Analytics SQL binding names it:
 * `events.analyticsEngine.<DATASET_NAME>`.
 * https://developers.cloudflare.com/analytics/sql-api/datasets/
 */
const DATASET = "events.analyticsEngine.kode_hits";

/** The blob column of a hit field: blobs are numbered from 1 in `HIT_BLOBS` order. */
function blob(name: (typeof HIT_BLOBS)[number]): string {
	return `blob${HIT_BLOBS.indexOf(name) + 1}`;
}

const FIELD_BLOBS: Readonly<Record<BreakdownField, string>> = {
	country: blob("country"),
	region: blob("region"),
	language: blob("language"),
	device: blob("device"),
	browser: blob("browser"),
	os: blob("os"),
	inApp: blob("inApp"),
	referrer: blob("referrer"),
	utmSource: blob("utmSource"),
	utmMedium: blob("utmMedium"),
	utmCampaign: blob("utmCampaign"),
};

// Sampling: Workers Analytics Engine datasets are adaptively sampled, and "the SQL API applies
// sample weights to supported aggregates" (https://developers.cloudflare.com/analytics/sql-api/datasets/),
// `COUNT` among them. So the queries use `count()` and never sum `_sample_interval` (counting both
// ways would count twice). Only functions from https://developers.cloudflare.com/analytics/sql-api/sql-reference/functions/
// are used. Bots are `double1 = 1`. The range comes in as ISO 8601 UTC strings, as the binding's
// example does (https://developers.cloudflare.com/analytics/sql-api/workers-binding/), and buckets
// go out as Unix seconds in UTC.
const BREAKDOWN_COLUMNS = BREAKDOWN_FIELDS.map((field) => `${FIELD_BLOBS[field]} AS ${field}`).join(
	", ",
);

export const HOURLY_QUERY = `SELECT index1 AS link, toUnixTimestamp(toStartOfHour(timestamp)) AS hour, ${blob("kind")} AS kind, ${BREAKDOWN_COLUMNS}, count() AS hits FROM ${DATASET} WHERE timestamp >= $from AND timestamp < $to AND double1 = 0 GROUP BY link, hour, kind, ${BREAKDOWN_FIELDS.join(", ")}`;

// A hit with no salt or no IP has an empty visitor: it counts as a hit, and as no visitor.
// `count(DISTINCT)` counts the empty value as one visitor, so one is taken off when the group has
// any: a group with only empty visitors has 0. `nullIf` is not a supported function, and exact
// `MIN` and `MAX` are rejected on adaptively sampled datasets such as this one, so `countIf` does
// the test. Aggregate `DISTINCT` is one of the exceptions the datasets page lists for Workers
// Analytics Engine datasets (https://developers.cloudflare.com/analytics/sql-api/datasets/).
const VISITORS = `count(DISTINCT ${blob("visitor")}) - if(countIf(isEmpty(${blob("visitor")})) > 0, 1, 0)`;
export const DAILY_BY_KIND_QUERY = `SELECT index1 AS link, toUnixTimestamp(toStartOfDay(timestamp)) AS day, ${blob("kind")} AS kind, count() AS hits, ${VISITORS} AS visitors FROM ${DATASET} WHERE timestamp >= $from AND timestamp < $to AND double1 = 0 GROUP BY link, day, kind`;
export const DAILY_ALL_QUERY = `SELECT index1 AS link, toUnixTimestamp(toStartOfDay(timestamp)) AS day, count() AS hits, ${VISITORS} AS visitors FROM ${DATASET} WHERE timestamp >= $from AND timestamp < $to AND double1 = 0 GROUP BY link, day`;

type Row = Readonly<Record<string, unknown>>;

/** A number as the binding answers it: ClickHouse writes 64-bit integers as strings. */
function numberOf(value: unknown): number {
	const number = Number(value);
	if (!Number.isFinite(number)) {
		throw new TypeError("Analytics SQL answered a count that is not a number.");
	}
	return number;
}

function textOf(value: unknown): string {
	return typeof value === "string" ? value : "";
}

/** The hit groups of the hourly query's answer. */
export function hitGroupsFromRows(rows: readonly Row[]): readonly HitGroup[] {
	return rows.map((row) => ({
		shortLinkId: textOf(row["link"]),
		hourMs: numberOf(row["hour"]) * 1000,
		kind: textOf(row["kind"]),
		values: perField((field) => textOf(row[field])),
		hits: numberOf(row["hits"]),
	}));
}

/** The daily counts of the two daily queries' answers: per kind, and over every kind. */
export function dailyCountsFromRows(
	byKind: readonly Row[],
	all: readonly Row[],
): readonly DailyCount[] {
	return [
		...byKind.map((row) => ({ row, kind: textOf(row["kind"]) })),
		...all.map((row) => ({ row, kind: "all" })),
	].map(({ row, kind }) => ({
		shortLinkId: textOf(row["link"]),
		dayMs: numberOf(row["day"]) * 1000,
		kind,
		hits: numberOf(row["hits"]),
		visitors: numberOf(row["visitors"]),
	}));
}

/** Reads the hits of the `HITS` dataset through the Analytics SQL binding. */
export class AnalyticsEngineHitTotalsSource implements HitTotalsSource {
	readonly #sql: AnalyticsSql;

	constructor(sql: AnalyticsSql) {
		this.#sql = sql;
	}

	async hitGroups(range: TimeRange): Promise<readonly HitGroup[]> {
		const { data } = await this.#sql.query({ query: HOURLY_QUERY, params: bounds(range) });
		return hitGroupsFromRows(data);
	}

	async dailyCounts(range: TimeRange): Promise<readonly DailyCount[]> {
		const params = bounds(range);
		const [byKind, all] = await Promise.all([
			this.#sql.query({ query: DAILY_BY_KIND_QUERY, params }),
			this.#sql.query({ query: DAILY_ALL_QUERY, params }),
		]);
		return dailyCountsFromRows(byKind.data, all.data);
	}
}

function bounds({ fromMs, toMs }: TimeRange): { from: string; to: string } {
	return { from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString() };
}
