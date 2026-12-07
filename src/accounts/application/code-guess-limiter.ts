import { RateLimiter } from "./rate-limiter";

/** The limit on codes typed on the code page, per IP. */
export abstract class CodeGuessLimiter extends RateLimiter {
	declare readonly kind: "code-guesses";
}
