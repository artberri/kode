import type { Clock } from "@/shared/building-blocks";

import type { ReportLimiter } from "../../application/report-limiter";

const MINUTE_MS = 60 * 1000;

/**
 * A report limiter that allows `limit` hits per key in any minute on the test's clock, as the
 * rate-limiting binding does, give or take where its windows start. A refused hit isn't counted.
 */
export class InMemoryReportLimiter implements ReportLimiter {
	readonly #limit: number;
	readonly #clock: Clock;
	readonly #hits = new Map<string, number[]>();

	/** Every key it was asked about, in order. */
	readonly asked: string[] = [];

	constructor(limit: number, clock: Clock) {
		this.#limit = limit;
		this.#clock = clock;
	}

	async allow(key: string): Promise<boolean> {
		this.asked.push(key);
		const now = this.#clock.now().getTime();
		const recent = (this.#hits.get(key) ?? []).filter((at) => at > now - MINUTE_MS);
		const allowed = recent.length < this.#limit;
		this.#hits.set(key, allowed ? [...recent, now] : recent);
		return await Promise.resolve(allowed);
	}
}
