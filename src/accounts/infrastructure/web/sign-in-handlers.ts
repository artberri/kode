import { isAppHostRequest } from "@/shared/routing/same-origin";

import type { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import type { RequestSignIn } from "../../application/request-sign-in";
import type { RequestSignUp } from "../../application/request-sign-up";
import {
	CHALLENGE_COOKIE,
	clearCookie,
	type CookieJar,
	SESSION_COOKIE,
	setChallengeCookie,
	setSessionCookie,
} from "./cookie-jar";
import { BOT_TOKEN_FIELD, TERMS_FIELD } from "./form-fields";
import { CODE_PAGE, DASHBOARD_PAGE, SIGN_IN_PAGE } from "./paths";

// What the sign-up, sign-in and code forms post to, behind their Server Actions. A handler takes
// the request's cookies and headers as plain interfaces, so tests drive it with fakes; the action
// around it only passes `cookies()` and `headers()` in and redirects where the handler says.

/** The request's headers, as `headers()` from `next/headers` gives them. */
export interface RequestHeaders {
	get(name: string): string | null;
}

export interface HandlerContext {
	readonly cookies: CookieJar;
	readonly headers: RequestHeaders;
	/** The app host's name, without a port: `appHostFor(isDev)`. */
	readonly appHost: string;
}

/** What the sign-up and sign-in forms show after a post: what was typed, and what went wrong. */
export interface RequestFormState {
	readonly status:
		| "idle"
		| "invalid-email"
		| "send-failed"
		| "bot-check-failed"
		| "rate-limited"
		| "terms-not-accepted"
		| "refused";
	readonly email: string;
}

/** What the code form shows after a post. */
export interface CodeFormState {
	readonly status: "idle" | "failed" | "rate-limited" | "refused";
	readonly code: string;
}

export interface Redirect<Status extends string> {
	readonly status: Status;
	readonly redirectTo: string;
}

function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === "string" ? value : "";
}

/** Whether a state-changing request came from a page on the app host: every handler asks first. */
export function fromAppHost({ headers, appHost }: HandlerContext): boolean {
	return isAppHostRequest({ origin: headers.get("origin"), host: headers.get("host"), appHost });
}

/**
 * Asks to sign up or in, with whether the sign-up form's terms box was ticked, which the sign-in
 * form has none of and its use case ignores. Once the email is sent, the browser holds the challenge's id and goes to
 * the code page; otherwise the form shows why, with what was typed.
 */
export async function handleRequest(
	useCase: Pick<RequestSignUp | RequestSignIn, "execute">,
	form: FormData,
	context: HandlerContext,
): Promise<RequestFormState | Redirect<"sent">> {
	const email = field(form, "email");
	if (!fromAppHost(context)) {
		return { status: "refused", email };
	}
	const ip = context.headers.get("cf-connecting-ip");
	const result = await useCase.execute({
		email,
		botToken: field(form, BOT_TOKEN_FIELD),
		termsAccepted: form.has(TERMS_FIELD),
		...(ip === null ? {} : { ip }),
	});
	if (result.status !== "sent") {
		return { status: result.status, email };
	}
	setChallengeCookie(context.cookies, result.challengeId);
	return { status: "sent", redirectTo: CODE_PAGE };
}

/**
 * Completes the browser's challenge with the typed code. Signed in, the browser holds the new
 * session, drops the challenge and goes to the dashboard; otherwise the form says the code failed,
 * the same way whatever the reason.
 */
export async function handleCode(
	useCase: Pick<CompleteChallengeByCode, "execute">,
	form: FormData,
	context: HandlerContext,
): Promise<CodeFormState | Redirect<"signed-in">> {
	const code = field(form, "code");
	if (!fromAppHost(context)) {
		return { status: "refused", code };
	}
	const { cookies, headers } = context;
	const ip = headers.get("cf-connecting-ip");
	const result = await useCase.execute({
		challengeId: cookies.get(CHALLENGE_COOKIE),
		code,
		currentSessionId: cookies.get(SESSION_COOKIE),
		...(ip === null ? {} : { ip }),
	});
	if (result.status !== "signed-in") {
		return { status: result.status, code };
	}
	setSessionCookie(cookies, result.sessionId);
	clearCookie(cookies, CHALLENGE_COOKIE);
	return { status: "signed-in", redirectTo: DASHBOARD_PAGE };
}

/**
 * Where the code page sends a browser instead of showing it: to the sign-in page when the browser
 * asked for no code, since there is nothing to type a code for.
 */
export function codePageRedirect(cookies: Pick<CookieJar, "get">): string | undefined {
	return cookies.get(CHALLENGE_COOKIE) === undefined ? SIGN_IN_PAGE : undefined;
}
