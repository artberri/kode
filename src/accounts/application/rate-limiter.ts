/**
 * Counts what one key, such as an IP, does in a period, and says whether it may do it once more.
 * Each limit is a port of its own that extends this one, so the container tells them apart.
 */
export abstract class RateLimiter {
	/** Counts one more for `key`, and answers whether it was within the limit. */
	abstract allow(key: string): Promise<boolean>;
}
