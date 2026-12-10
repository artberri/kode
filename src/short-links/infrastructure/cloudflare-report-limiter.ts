import type { ReportLimiter } from "../application/report-limiter";

/**
 * The report form's per-IP limit, kept by Cloudflare's rate-limiting binding, whose limit and
 * period are set in wrangler.jsonc. It counts per Cloudflare location, so it is approximate.
 */
export class CloudflareReportLimiter implements ReportLimiter {
	readonly #binding: RateLimit;

	constructor(binding: RateLimit) {
		this.#binding = binding;
	}

	async allow(key: string): Promise<boolean> {
		const { success } = await this.#binding.limit({ key });
		return success;
	}
}
