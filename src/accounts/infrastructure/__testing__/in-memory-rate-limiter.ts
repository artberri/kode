import type { Clock } from "@/shared/building-blocks";

import type { RateLimiter } from "../../application/rate-limiter";

const MINUTE_MS = 60 * 1000;

/**
 * A rate limiter that allows `limit` hits per key in any period of `periodMs` on the test's clock,
 * as the rate-limiting binding does, give or take where its windows start. A refused hit isn't
 * counted. `Kind` names the port it stands for.
 */
export class InMemoryRateLimiter<Kind extends string> implements RateLimiter {
	declare readonly kind: Kind;
	readonly #limit: number;
	readonly #clock: Clock;
	readonly #periodMs: number;
	readonly #hits = new Map<string, number[]>();

	constructor(limit: number, clock: Clock, periodMs: number = MINUTE_MS) {
		this.#limit = limit;
		this.#clock = clock;
		this.#periodMs = periodMs;
	}

	/** Every key it was asked about, in order. */
	readonly asked: string[] = [];

	async allow(key: string): Promise<boolean> {
		this.asked.push(key);
		const now = this.#clock.now().getTime();
		const recent = (this.#hits.get(key) ?? []).filter((at) => at > now - this.#periodMs);
		const allowed = recent.length < this.#limit;
		this.#hits.set(key, allowed ? [...recent, now] : recent);
		return await Promise.resolve(allowed);
	}
}
