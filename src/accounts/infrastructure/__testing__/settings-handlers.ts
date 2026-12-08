import { CHALLENGE_COOKIE, SESSION_COOKIE } from "../web/cookie-jar";
import {
	handleEmailChangeCode,
	handleEmailChangeRequest,
	handleReauthenticationCode,
	handleStartReauthentication,
} from "../web/settings-handlers";
import { codeOf, onlyMessage } from "./helpers";
import { InMemoryCookieJar } from "./in-memory-cookie-jar";
import { reauthenticationSetup, SESSION_SECRET } from "./reauthentication";

// The settings handlers driven as the settings forms post to them, over the fakes, for their tests.

export const APP_HOST = "app.kode.eus";
export const FROM_APP = { origin: "https://app.kode.eus", host: APP_HOST };

function headers({ origin, host }: { readonly origin?: string; readonly host?: string }) {
	const values = new Map<string, string>();
	if (origin !== undefined) values.set("origin", origin);
	if (host !== undefined) values.set("host", host);
	return { get: (name: string) => values.get(name.toLowerCase()) ?? null };
}

function form(fields: Readonly<Record<string, string>>): FormData {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) data.set(name, value);
	return data;
}

/** A browser signed in to the account: it holds the session cookie. */
function browser(): InMemoryCookieJar {
	return new InMemoryCookieJar({ [SESSION_COOKIE]: SESSION_SECRET });
}

function context(cookies: InMemoryCookieJar, from: object = FROM_APP) {
	return { cookies, headers: headers(from), appHost: APP_HOST };
}

/** The challenge cookie a browser holds. */
function challengeOf(cookies: InMemoryCookieJar): string | undefined {
	return cookies.get(CHALLENGE_COOKIE);
}

/** A code other than `code`, the same length. */
export function wrongCodeFor(code: string): string {
	return code === "000000" ? "000001" : "000000";
}

/**
 * The re-authentication setup, and its handlers as a browser signed in to the account posts to
 * them: `browser()` holds the session cookie.
 */
export async function settingsHandlers() {
	const setup = await reauthenticationSetup();
	const startCheck = async (cookies = browser(), from: object = FROM_APP) =>
		await handleStartReauthentication(
			setup.startReauthentication,
			"helbidea",
			context(cookies, from),
		);
	const typeCheckCode = async (cookies: InMemoryCookieJar, code: string, next = "helbidea") =>
		await handleReauthenticationCode(
			setup.completeReauthentication,
			form({ code, ondoren: next }),
			context(cookies),
		);
	const requestChange = async (
		cookies: InMemoryCookieJar,
		email: string,
		from: object = FROM_APP,
	) =>
		await handleEmailChangeRequest(
			setup.requestEmailChange,
			form({ email }),
			context(cookies, from),
		);
	const typeChangeCode = async (cookies: InMemoryCookieJar, code: string) =>
		await handleEmailChangeCode(setup.completeEmailChange, form({ code }), context(cookies));
	/** The code the last email carried. */
	const sentCode = () => codeOf(onlyMessage(setup.sender));
	return {
		...setup,
		browser,
		startCheck,
		typeCheckCode,
		requestChange,
		typeChangeCode,
		sentCode,
		challengeOf,
	};
}
