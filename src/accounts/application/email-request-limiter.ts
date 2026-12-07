import { RateLimiter } from "./rate-limiter";

/** The limit on email requests from the sign-up and sign-in forms, per IP. */
export abstract class EmailRequestLimiter extends RateLimiter {
	declare readonly kind: "email-requests";
}
