import { ipRateKey } from "@/shared/network/ip-rate-key";
import type { Logger } from "@/shared/observability";

import type { RateLimiter } from "./rate-limiter";

/** Why a request or a code was refused before anything was checked or sent, for its log line. */
export type RateLimitReason = "rate-limit-ip" | "rate-limit-address" | "rate-limit-guesses";

/** Logs why a limit refused something, as a fixed token: never the IP or the address. */
export function logRateLimited(reason: RateLimitReason, logger: Logger): void {
	logger.log({ event: "accounts.check_rate_limit", outcome: "refused", reason });
}

/**
 * Whether the IP something came from is still within `limiter`'s limit, counting it, and logging
 * `reason` if not. An IPv6 address counts by its /64 prefix.
 */
export async function withinIpLimit(
	ip: string | undefined,
	limiter: RateLimiter,
	reason: RateLimitReason,
	logger: Logger,
): Promise<boolean> {
	const allowed = await limiter.allow(ipRateKey(ip));
	if (!allowed) {
		logRateLimited(reason, logger);
	}
	return allowed;
}
