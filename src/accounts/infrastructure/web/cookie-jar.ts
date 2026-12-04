import { CHALLENGE_LIFETIME_MS } from "../../domain/email-challenge";
import { SESSION_MAX_MS } from "../../domain/session";

// The two cookies of the app host (docs/decisions/0004, 0008). The `__Host-` prefix makes the
// browser insist on `Secure`, path `/` and no `Domain`, so neither can reach kode.eus.

/** The id of the challenge this browser asked for, until its code is typed. */
export const CHALLENGE_COOKIE = "__Host-kode_challenge";

/** The session's secret, which the store keeps only hashed. */
export const SESSION_COOKIE = "__Host-kode_session";

/** What every cookie of the app host is set with, and how long it lasts, in seconds. */
export interface CookieOptions {
	readonly httpOnly: true;
	readonly secure: true;
	readonly sameSite: "lax";
	readonly path: "/";
	/** 0 clears the cookie. */
	readonly maxAge: number;
}

/**
 * The browser's cookies, as a handler reads and sets them: `cookies()` from `next/headers` in a
 * Server Action, a fake in tests. It has no `delete`, which would clear a `__Host-` cookie without
 * `Secure`, and the browser would ignore that: `clearCookie` sets it empty and expired instead.
 */
export interface CookieJar {
	get(name: string): string | undefined;
	set(name: string, value: string, options: CookieOptions): void;
}

function options(maxAgeMs: number): CookieOptions {
	return { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: maxAgeMs / 1000 };
}

/** Holds a challenge's id for as long as the challenge lasts. */
export function setChallengeCookie(cookies: CookieJar, challengeId: string): void {
	cookies.set(CHALLENGE_COOKIE, challengeId, options(CHALLENGE_LIFETIME_MS));
}

/**
 * Holds the session's secret until the session's 90-day cap. It never changes after sign-in: the
 * 14-day idle limit is the server's to enforce.
 */
export function setSessionCookie(cookies: CookieJar, sessionId: string): void {
	cookies.set(SESSION_COOKIE, sessionId, options(SESSION_MAX_MS));
}

export function clearCookie(cookies: CookieJar, name: string): void {
	cookies.set(name, "", options(0));
}
