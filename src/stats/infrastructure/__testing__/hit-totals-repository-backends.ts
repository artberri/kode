import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { HitTotalsRepository } from "../../application/hit-totals-repository";
import {
	type DailyTotals,
	type HourlyTotals,
	isRowKind,
	type TotalsRowKind,
} from "../../domain/hit-totals";
import { D1HitTotalsRepository } from "../d1-hit-totals-repository";
import { InMemoryHitTotalsRepository } from "./in-memory-hit-totals-repository";

// What the totals repository's contract test runs against: the fake and the D1 repository, each
// with a way to read the rows back.

export interface HitTotalsStore {
	readonly repository: HitTotalsRepository;
	hourly(): Promise<readonly HourlyTotals[]>;
	daily(): Promise<readonly DailyTotals[]>;
}

export interface OpenHitTotalsBackend {
	/** A store with no rows. */
	empty(): Promise<HitTotalsStore>;
	dispose(): Promise<void>;
}

export interface HitTotalsBackend {
	readonly name: string;
	open(): Promise<OpenHitTotalsBackend>;
}

const sorted = <Row extends { shortLinkId: string; kind: string }>(rows: readonly Row[]) =>
	rows.toSorted((a, b) => `${a.shortLinkId}${a.kind}`.localeCompare(`${b.shortLinkId}${b.kind}`));

const inMemory: HitTotalsBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			empty: async () => {
				const repository = new InMemoryHitTotalsRepository();
				return await Promise.resolve({
					repository,
					hourly: async () =>
						await Promise.resolve(sorted([...repository.hourly.values()])),
					daily: async () =>
						await Promise.resolve(sorted([...repository.daily.values()])),
				});
			},
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

interface HourlyRow {
	account_id: string;
	short_link_id: string;
	hour_ms: number;
	kind: string;
	hits: number;
	country: string;
	region: string;
	language: string;
	device: string;
	browser: string;
	os: string;
	in_app: string;
	referrer: string;
	utm_source: string;
	utm_medium: string;
	utm_campaign: string;
}

interface DailyRow {
	account_id: string;
	short_link_id: string;
	day_ms: number;
	kind: string;
	hits: number;
	visitors: number;
}

/** A breakdown column's JSON as a map of counts. */
function breakdownOf(text: string): Record<string, number> {
	const parsed: unknown = JSON.parse(text);
	if (typeof parsed !== "object" || parsed === null) {
		throw new TypeError("A breakdown is a JSON object.");
	}
	return Object.fromEntries(Object.entries(parsed).map(([value, hits]) => [value, Number(hits)]));
}

function kindOf(kind: string): TotalsRowKind {
	if (!isRowKind(kind)) {
		throw new TypeError(`Unknown kind ${kind}`);
	}
	return kind;
}

function toHourly(row: HourlyRow): HourlyTotals {
	return {
		accountId: row.account_id,
		shortLinkId: row.short_link_id,
		hourMs: row.hour_ms,
		kind: kindOf(row.kind),
		hits: row.hits,
		breakdowns: {
			country: breakdownOf(row.country),
			region: breakdownOf(row.region),
			language: breakdownOf(row.language),
			device: breakdownOf(row.device),
			browser: breakdownOf(row.browser),
			os: breakdownOf(row.os),
			inApp: breakdownOf(row.in_app),
			referrer: breakdownOf(row.referrer),
			utmSource: breakdownOf(row.utm_source),
			utmMedium: breakdownOf(row.utm_medium),
			utmCampaign: breakdownOf(row.utm_campaign),
		},
	};
}

function toDaily(row: DailyRow): DailyTotals {
	return {
		accountId: row.account_id,
		shortLinkId: row.short_link_id,
		dayMs: row.day_ms,
		kind: kindOf(row.kind),
		hits: row.hits,
		visitors: row.visitors,
	};
}

async function emptyD1(local: LocalD1): Promise<HitTotalsStore> {
	await local.binding.batch([
		local.binding.prepare("DELETE FROM stats_hourly"),
		local.binding.prepare("DELETE FROM stats_daily"),
		local.binding.prepare("DELETE FROM stats_roll_up"),
	]);
	return {
		repository: new D1HitTotalsRepository(
			local.binding,
			new FixedClock(new Date("2027-01-10T12:00:00Z")),
		),
		hourly: async () => {
			const { results } = await local.binding
				.prepare("SELECT * FROM stats_hourly")
				.all<HourlyRow>();
			return sorted(results.map((row) => toHourly(row)));
		},
		daily: async () => {
			const { results } = await local.binding
				.prepare("SELECT * FROM stats_daily")
				.all<DailyRow>();
			return sorted(results.map((row) => toDaily(row)));
		},
	};
}

const d1: HitTotalsBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		return { empty: async () => await emptyD1(local), dispose: local.dispose };
	},
};

/** Every store the contract test runs against. */
export const HIT_TOTALS_BACKENDS: readonly HitTotalsBackend[] = [inMemory, d1];
