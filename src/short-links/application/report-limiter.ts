/**
 * Counts the reports one key, an IP, sends in a period, and says whether it may send one more
 * (5 a minute: wrangler.jsonc's `REPORT_LIMITER`).
 */
export abstract class ReportLimiter {
	/** Counts one more for `key`, and answers whether it was within the limit. */
	abstract allow(key: string): Promise<boolean>;
}
