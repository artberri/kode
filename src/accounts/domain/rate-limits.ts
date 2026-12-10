// The limits on the sign-up and sign-in forms, which send email (docs/decisions/0009): per IP
// through Cloudflare's rate-limiting binding, per address counted in D1.

const MINUTE_MS = 60 * 1000;

/** Email requests one IP may make in a minute; wrangler.jsonc's `EMAIL_REQUEST_LIMITER` agrees. */
export const EMAIL_REQUESTS_PER_IP_PER_MINUTE = 5;

/** Codes one IP may type in a minute; wrangler.jsonc's `CODE_GUESS_LIMITER` agrees. */
export const CODE_GUESSES_PER_IP_PER_MINUTE = 20;

/** How many requests one address may get in each window, from either form. */
export const ADDRESS_REQUEST_LIMITS: readonly {
	readonly windowMs: number;
	readonly max: number;
}[] = [
	{ windowMs: 15 * MINUTE_MS, max: 3 },
	{ windowMs: 24 * 60 * MINUTE_MS, max: 10 },
];

/** The longest window, after which a counted request no longer matters. */
export const ADDRESS_REQUESTS_KEPT_MS = Math.max(
	...ADDRESS_REQUEST_LIMITS.map(({ windowMs }) => windowMs),
);

/** Whether an address that got `counts[i]` requests in window `i` may get one more. */
export function addressMayRequest(counts: readonly number[]): boolean {
	return ADDRESS_REQUEST_LIMITS.every(({ max }, index) => (counts[index] ?? 0) < max);
}
