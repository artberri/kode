import { contextAccountId, runWithContext } from "@/shared/observability";

import { CHALLENGE_COOKIE, SESSION_COOKIE } from "../web/cookie-jar";
import { handleDeleteAccount } from "../web/session-handlers";
import {
	handleEmailChangeCode,
	handleEmailChangeRequest,
	handleReauthenticationCode,
	handleStartReauthentication,
	type NextStep,
} from "../web/settings-handlers";
import { codeOf, onlyMessage } from "./helpers";
import { InMemoryCookieJar } from "./in-memory-cookie-jar";
import { reauthenticationSetup, SESSION_SECRET } from "./reauthentication";

// The settings handlers driven as the settings forms post to them, over the fakes, for their tests.

export const APP_HOST = "app.kode.eus";
export const FROM_APP = { origin: "https://app.kode.eus", host: APP_HOST };
export const SITE_HOME = "https://kode.eus/";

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
 * The delete form's handler, as a browser posts `email` to it: gives back its answer and the
 * account id its log context held.
 */
function deletionHandler(setup: Awaited<ReturnType<typeof reauthenticationSetup>>) {
	return async (cookies: InMemoryCookieJar, email: string, from: object = FROM_APP) =>
		await runWithContext(async () => {
			const answer = await handleDeleteAccount(
				setup,
				form({ email }),
				SITE_HOME,
				context(cookies, from),
			);
			return { answer, loggedAccountId: contextAccountId() };
		});
}

/**
 * The re-authentication setup, and its handlers as a browser signed in to the account posts to
 * them: `browser()` holds the session cookie.
 */
export async function settingsHandlers() {
	const setup = await reauthenticationSetup();
	const startCheck = async (
		cookies = browser(),
		from: object = FROM_APP,
		step: NextStep = "helbidea",
	) =>
		await handleStartReauthentication(
			setup.startReauthentication,
			step,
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
		confirmDeletion: deletionHandler(setup),
		browser,
		startCheck,
		typeCheckCode,
		requestChange,
		typeChangeCode,
		sentCode,
		challengeOf,
	};
}
