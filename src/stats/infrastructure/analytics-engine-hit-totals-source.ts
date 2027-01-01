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

/** The dataset `HITS` writes to (wrangler.redirect.jsonc). */
const DATASET = "kode_hits";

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

// Sampling: the Analytics SQL binding weights `count()` by the sample interval itself, so the
// queries never sum `_sample_interval` (counting both ways would count twice). Bots are
// `double1 = 1`. Time comes in as Unix seconds, and buckets go out as Unix seconds in UTC.
const BREAKDOWN_COLUMNS = BREAKDOWN_FIELDS.map((field) => `${FIELD_BLOBS[field]} AS ${field}`).join(
	", ",
);

export const HOURLY_QUERY = `SELECT index1 AS link, toUnixTimestamp(toStartOfHour(timestamp)) AS hour, ${blob("kind")} AS kind, ${BREAKDOWN_COLUMNS}, count() AS hits FROM ${DATASET} WHERE timestamp >= toDateTime($from) AND timestamp < toDateTime($to) AND double1 = 0 GROUP BY link, hour, kind, ${BREAKDOWN_FIELDS.join(", ")}`;

// A hit with no salt or no IP has an empty visitor: it counts as a hit, and as no visitor.
const VISITOR = `nullIf(${blob("visitor")}, '')`;
export const DAILY_BY_KIND_QUERY = `SELECT index1 AS link, toUnixTimestamp(toStartOfDay(timestamp)) AS day, ${blob("kind")} AS kind, count() AS hits, count(DISTINCT ${VISITOR}) AS visitors FROM ${DATASET} WHERE timestamp >= toDateTime($from) AND timestamp < toDateTime($to) AND double1 = 0 GROUP BY link, day, kind`;
export const DAILY_ALL_QUERY = `SELECT index1 AS link, toUnixTimestamp(toStartOfDay(timestamp)) AS day, count() AS hits, count(DISTINCT ${VISITOR}) AS visitors FROM ${DATASET} WHERE timestamp >= toDateTime($from) AND timestamp < toDateTime($to) AND double1 = 0 GROUP BY link, day`;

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
		const { data } = await this.#sql.query({ query: HOURLY_QUERY, params: seconds(range) });
		return hitGroupsFromRows(data);
	}

	async dailyCounts(range: TimeRange): Promise<readonly DailyCount[]> {
		const params = seconds(range);
		const [byKind, all] = await Promise.all([
			this.#sql.query({ query: DAILY_BY_KIND_QUERY, params }),
			this.#sql.query({ query: DAILY_ALL_QUERY, params }),
		]);
		return dailyCountsFromRows(byKind.data, all.data);
	}
}

function seconds({ fromMs, toMs }: TimeRange): { from: number; to: number } {
	return { from: fromMs / 1000, to: toMs / 1000 };
}
