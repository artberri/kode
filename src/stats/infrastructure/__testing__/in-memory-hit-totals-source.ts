import type { HitTotalsSource, TimeRange } from "../../application/hit-totals-source";
import {
	type BreakdownField,
	perField,
	type DailyCount,
	type HitGroup,
	startOfDay,
	startOfHour,
} from "../../domain/hit-totals";

/** A recorded hit as the fake keeps it: when it happened, and whether it was a bot. */
export interface StoredHit {
	readonly shortLinkId: string;
	readonly at: number;
	readonly kind: string;
	readonly bot?: boolean;
	readonly visitor?: string;
	readonly values?: Partial<Record<BreakdownField, string>>;
}

/** Recorded hits kept in memory, read the way the Analytics Engine query reads them. */
export class InMemoryHitTotalsSource implements HitTotalsSource {
	hits: StoredHit[] = [];
	/** The error the next reads throw, for a source that is down. */
	failure: Error | undefined;

	add(...hits: readonly StoredHit[]): void {
		this.hits.push(...hits);
	}

	async hitGroups({ fromMs, toMs }: TimeRange): Promise<readonly HitGroup[]> {
		this.#check();
		const groups = new Map<string, HitGroup>();
		for (const hit of this.#between(fromMs, toMs)) {
			const values = perField((field) => hit.values?.[field] ?? "");
			const hourMs = startOfHour(hit.at);
			const key = JSON.stringify([hit.shortLinkId, hourMs, hit.kind, values]);
			const group = groups.get(key);
			groups.set(key, {
				shortLinkId: hit.shortLinkId,
				hourMs,
				kind: hit.kind,
				values,
				hits: (group?.hits ?? 0) + 1,
			});
		}
		return await Promise.resolve([...groups.values()]);
	}

	async dailyCounts({ fromMs, toMs }: TimeRange): Promise<readonly DailyCount[]> {
		this.#check();
		const buckets = new Map<string, { hits: number; visitors: Set<string>; row: DailyCount }>();
		for (const hit of this.#between(fromMs, toMs)) {
			const dayMs = startOfDay(hit.at);
			for (const kind of [hit.kind, "all"]) {
				const key = `${hit.shortLinkId}|${dayMs}|${kind}`;
				const bucket = buckets.get(key) ?? {
					hits: 0,
					visitors: new Set<string>(),
					row: { shortLinkId: hit.shortLinkId, dayMs, kind, hits: 0, visitors: 0 },
				};
				bucket.hits += 1;
				if (hit.visitor !== undefined && hit.visitor !== "") {
					bucket.visitors.add(hit.visitor);
				}
				buckets.set(key, bucket);
			}
		}
		return await Promise.resolve(
			[...buckets.values()].map(({ hits, visitors, row }) =>
				Object.assign({}, row, { hits, visitors: visitors.size }),
			),
		);
	}

	#between(fromMs: number, toMs: number): StoredHit[] {
		return this.hits.filter((hit) => hit.bot !== true && hit.at >= fromMs && hit.at < toMs);
	}

	#check(): void {
		if (this.failure !== undefined) {
			throw this.failure;
		}
	}
}
