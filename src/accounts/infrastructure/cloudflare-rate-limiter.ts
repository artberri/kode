import type { RateLimiter } from "../application/rate-limiter";

/**
 * A limit kept by Cloudflare's rate-limiting binding, whose limit and period are set in
 * wrangler.jsonc. It counts per Cloudflare location, so it is approximate. `Kind` names the port.
 */
export class CloudflareRateLimiter<Kind extends string> implements RateLimiter {
	declare readonly kind: Kind;
	readonly #binding: RateLimit;

	constructor(binding: RateLimit) {
		this.#binding = binding;
	}

	async allow(key: string): Promise<boolean> {
		const { success } = await this.#binding.limit({ key });
		return success;
	}
}
