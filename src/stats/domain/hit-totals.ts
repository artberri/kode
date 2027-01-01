/** The kinds of hit the totals keep (docs/decisions/0037-bio-page-button-clicks.md), or `all` of them. */
export const TOTALS_KINDS = ["click", "qr", "button", "view"] as const;
export type TotalsKind = (typeof TOTALS_KINDS)[number];
export type TotalsRowKind = TotalsKind | "all";

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

/** The breakdown fields STATS_PRIVACY.md lists, in the order of a hit's blobs. */
export const BREAKDOWN_FIELDS = [
	"country",
	"region",
	"language",
	"device",
	"browser",
	"os",
	"inApp",
	"referrer",
	"utmSource",
	"utmMedium",
	"utmCampaign",
] as const;
export type BreakdownField = (typeof BREAKDOWN_FIELDS)[number];

/** A breakdown: how many hits each value had. */
export type Breakdown = Readonly<Record<string, number>>;

/** How many values a breakdown keeps in an hour, and the key that adds up the rest. */
export const BREAKDOWN_LIMIT = 100;
export const OTHER_VALUE = "*other*";

/** The hits of one link in one hour, of one kind and with one value of each breakdown field. */
export interface HitGroup {
	readonly shortLinkId: string;
	readonly hourMs: number;
	readonly kind: string;
	readonly values: Readonly<Record<BreakdownField, string>>;
	readonly hits: number;
}

/** A link's hits and distinct visitors on one UTC day, of one kind or of `all`. */
export interface DailyCount {
	readonly shortLinkId: string;
	readonly dayMs: number;
	readonly kind: string;
	readonly hits: number;
	readonly visitors: number;
}

/** A link's totals for one hour and kind, the owner's id beside them. */
export interface HourlyTotals {
	readonly accountId: string;
	readonly shortLinkId: string;
	readonly hourMs: number;
	readonly kind: TotalsRowKind;
	readonly hits: number;
	readonly breakdowns: Readonly<Record<BreakdownField, Breakdown>>;
}

/** A link's totals for one UTC day and kind. */
export interface DailyTotals {
	readonly accountId: string;
	readonly shortLinkId: string;
	readonly dayMs: number;
	readonly kind: TotalsRowKind;
	readonly hits: number;
	readonly visitors: number;
}

/** A value for each breakdown field, made by `make`. */
export function perField<Value>(
	make: (field: BreakdownField) => Value,
): Record<BreakdownField, Value> {
	return {
		country: make("country"),
		region: make("region"),
		language: make("language"),
		device: make("device"),
		browser: make("browser"),
		os: make("os"),
		inApp: make("inApp"),
		referrer: make("referrer"),
		utmSource: make("utmSource"),
		utmMedium: make("utmMedium"),
		utmCampaign: make("utmCampaign"),
	};
}

/** Whether a row's kind is one the totals keep: a hit kind, or `all`. */
export function isRowKind(kind: string): kind is TotalsRowKind {
	return kind === "all" || isKind(kind);
}

export function startOfHour(ms: number): number {
	return Math.floor(ms / HOUR_MS) * HOUR_MS;
}

export function startOfDay(ms: number): number {
	return Math.floor(ms / DAY_MS) * DAY_MS;
}

function isKind(kind: string): kind is TotalsKind {
	return (TOTALS_KINDS as readonly string[]).includes(kind);
}

/** The 100 commonest values, ties by value, and the rest added up as "Other". */
function capped(counts: ReadonlyMap<string, number>): Breakdown {
	const sorted = [...counts].toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b));
	const kept = sorted.slice(0, BREAKDOWN_LIMIT);
	const other = sorted.slice(BREAKDOWN_LIMIT).reduce((sum, [, hits]) => sum + hits, 0);
	// `Object.fromEntries` keeps a value such as `__proto__` as a key, which assigning to `{}` wouldn't.
	return Object.fromEntries(other > 0 ? [...kept, [OTHER_VALUE, other]] : kept);
}

/**
 * The hourly totals of the groups, for the links in `owners` (link id to account id): a link that
 * no longer exists is left out. Each hour and link has a row per kind and one for `all` of them;
 * every breakdown keeps its 100 commonest values.
 */
export function hourlyTotals(
	groups: readonly HitGroup[],
	owners: ReadonlyMap<string, string>,
): readonly HourlyTotals[] {
	const buckets = new Map<
		string,
		{ group: HitGroup; kind: TotalsRowKind; members: HitGroup[] }
	>();
	for (const group of groups) {
		if (!isKind(group.kind) || !owners.has(group.shortLinkId)) {
			continue;
		}
		for (const kind of [group.kind, "all"] as const) {
			const key = `${group.shortLinkId}|${group.hourMs}|${kind}`;
			const bucket = buckets.get(key) ?? { group, kind, members: [] };
			bucket.members.push(group);
			buckets.set(key, bucket);
		}
	}
	return [...buckets.values()].map(({ group, kind, members }) => {
		const breakdowns = perField((field) => {
			const counts = new Map<string, number>();
			for (const member of members) {
				counts.set(
					member.values[field],
					(counts.get(member.values[field]) ?? 0) + member.hits,
				);
			}
			return capped(counts);
		});
		return {
			accountId: owners.get(group.shortLinkId) ?? "",
			shortLinkId: group.shortLinkId,
			hourMs: group.hourMs,
			kind,
			hits: members.reduce((sum, member) => sum + member.hits, 0),
			breakdowns,
		};
	});
}

/** The daily totals of the counts, for the links in `owners`. */
export function dailyTotals(
	counts: readonly DailyCount[],
	owners: ReadonlyMap<string, string>,
): readonly DailyTotals[] {
	return counts.flatMap((count) => {
		const accountId = owners.get(count.shortLinkId);
		if (accountId === undefined || !isRowKind(count.kind)) {
			return [];
		}
		return [
			{
				accountId,
				shortLinkId: count.shortLinkId,
				dayMs: count.dayMs,
				kind: count.kind,
				hits: count.hits,
				visitors: count.visitors,
			},
		];
	});
}

/** How long before the last run's end the next one starts again, for hits that arrive late. */
export const ROLL_UP_OVERLAP_MS = 3 * HOUR_MS;

/** How many days Analytics Engine keeps a hit. */
export const ANALYTICS_RETENTION_DAYS = 90;

export interface RollUpWindow {
	/** Hits in `[fromMs, toMs)` give the hourly totals. */
	readonly fromMs: number;
	readonly toMs: number;
	/** Whole UTC days the window touches, `[dayFromMs, dayToMs)`, for the daily totals. */
	readonly dayFromMs: number;
	readonly dayToMs: number;
}

/**
 * What a run covers: from the last run's end minus three hours, rounded down to the hour, or, for
 * the first run, from the first whole UTC day Analytics Engine still holds; to now, but at most one
 * day after the start, so a run after a pause catches up over several.
 */
export function rollUpWindow(nowMs: number, upToMs: number | undefined): RollUpWindow {
	const fromMs =
		upToMs === undefined
			? startOfDay(nowMs - ANALYTICS_RETENTION_DAYS * DAY_MS) + DAY_MS
			: startOfHour(upToMs - ROLL_UP_OVERLAP_MS);
	const toMs = Math.max(fromMs, Math.min(nowMs, fromMs + DAY_MS));
	return {
		fromMs,
		toMs,
		dayFromMs: startOfDay(fromMs),
		dayToMs: startOfDay(Math.max(toMs - 1, fromMs)) + DAY_MS,
	};
}

/** How long totals are kept: 25 months, after which the daily job deletes them (docs/decisions/0013). */
export const TOTALS_RETENTION_MONTHS = 25;

/** The time before which a total is too old to keep, at `nowMs`: 25 calendar months back. */
export function retentionLimit(nowMs: number): number {
	const now = new Date(nowMs);
	const month = now.getUTCMonth() - TOTALS_RETENTION_MONTHS;
	// A day the target month lacks (the 31st) would roll over into the next month: clamp it.
	const lastDay = new Date(Date.UTC(now.getUTCFullYear(), month + 1, 0)).getUTCDate();
	return Date.UTC(
		now.getUTCFullYear(),
		month,
		Math.min(now.getUTCDate(), lastDay),
		now.getUTCHours(),
		now.getUTCMinutes(),
		now.getUTCSeconds(),
		now.getUTCMilliseconds(),
	);
}
