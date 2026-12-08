import type { CompleteEmailChange } from "../../application/complete-email-change";
import type { CompleteReauthentication } from "../../application/complete-reauthentication";
import type { RequestEmailChange } from "../../application/request-email-change";
import type { StartReauthentication } from "../../application/start-reauthentication";
import {
	CHALLENGE_COOKIE,
	clearCookie,
	type CookieJar,
	SESSION_COOKIE,
	setChallengeCookie,
} from "./cookie-jar";
import {
	DELETE_ACCOUNT_PAGE,
	EMAIL_CHANGE_CODE_PAGE,
	EMAIL_CHANGE_PAGE,
	EMAIL_CHANGED_PAGE,
	REAUTHENTICATION_PAGE,
	SETTINGS_PAGE,
	SIGN_IN_PAGE,
} from "./paths";
import {
	type CodeFormState,
	fromAppHost,
	type HandlerContext,
	type Redirect,
} from "./sign-in-handlers";

// What the settings page's sensitive actions post to, behind their Server Actions, as the sign-in
// handlers are: the request's cookies and headers come in as plain interfaces.

/**
 * The pages the re-authentication check leads to, by the name the code page's `ondoren` field and
 * query carry: a fixed list, so no post can send the browser anywhere else.
 */
const NEXT_PAGES: ReadonlyMap<string, string> = new Map([
	["helbidea", EMAIL_CHANGE_PAGE],
	["ezabatu", DELETE_ACCOUNT_PAGE],
]);

/** A step the check leads to: changing the address, or deleting the account. */
export type NextStep = "helbidea" | "ezabatu";

/** The field and query parameter that carry the step after the check. */
export const NEXT_FIELD = "ondoren";

/** The page a step leads to, or the settings page for any value that names none. */
export function nextPage(step: string | null | undefined): string {
	return NEXT_PAGES.get(step ?? "") ?? SETTINGS_PAGE;
}

/** What a settings button that starts the check shows after a post. */
export interface StartCheckState {
	readonly status: "idle" | "send-failed" | "rate-limited" | "refused";
}

/** What the new-address form shows after a post: what was typed, and what went wrong. */
export interface EmailChangeFormState {
	readonly status:
		| "idle"
		| "invalid-email"
		| "same-email"
		| "reauthentication-needed"
		| "send-failed"
		| "rate-limited"
		| "refused";
	readonly email: string;
}

/** What the delete form shows after a post: what was typed, and what went wrong. */
export interface DeleteAccountFormState {
	readonly status: "idle" | "wrong-email" | "reauthentication-needed" | "refused";
	readonly email: string;
}

/** What starting the check answers. */
export type StartCheckAnswer = StartCheckState | Redirect<"passed" | "code-sent" | "signed-out">;

/** What the new-address form's action answers. */
export type EmailChangeAnswer = EmailChangeFormState | Redirect<"sent" | "signed-out">;

/** What the delete form's action answers. */
export type DeleteAccountAnswer = DeleteAccountFormState | Redirect<"deleted" | "signed-out">;

const SIGNED_OUT: Redirect<"signed-out"> = { status: "signed-out", redirectTo: SIGN_IN_PAGE };

function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === "string" ? value : "";
}

function ipOf({ headers }: HandlerContext): { readonly ip?: string } {
	const ip = headers.get("cf-connecting-ip");
	return ip === null ? {} : { ip };
}

/**
 * Starts the check in front of `next`: a recent sign-in goes straight there; otherwise the code
 * goes to the account's address, and the browser holds the challenge and goes to type it.
 */
export async function handleStartReauthentication(
	useCase: Pick<StartReauthentication, "execute">,
	next: NextStep,
	context: HandlerContext,
): Promise<StartCheckAnswer> {
	if (!fromAppHost(context)) {
		return { status: "refused" };
	}
	const sessionId = context.cookies.get(SESSION_COOKIE);
	if (sessionId === undefined) {
		return SIGNED_OUT;
	}
	const result = await useCase.execute({ sessionId, ...ipOf(context) });
	if (result.status === "passed") {
		return { status: "passed", redirectTo: nextPage(next) };
	}
	if (result.status === "signed-out") {
		return SIGNED_OUT;
	}
	if (result.status !== "code-sent") {
		return { status: result.status };
	}
	setChallengeCookie(context.cookies, result.challengeId);
	return { status: "code-sent", redirectTo: `${REAUTHENTICATION_PAGE}?${NEXT_FIELD}=${next}` };
}

/**
 * Completes the check with the typed code: the browser drops the challenge and goes on to the step
 * its form names; otherwise the form says the code failed, the same way whatever the reason.
 */
export async function handleReauthenticationCode(
	useCase: Pick<CompleteReauthentication, "execute">,
	form: FormData,
	context: HandlerContext,
): Promise<CodeFormState | Redirect<"passed" | "signed-out">> {
	const code = field(form, "code");
	if (!fromAppHost(context)) {
		return { status: "refused", code };
	}
	const { cookies } = context;
	const sessionId = cookies.get(SESSION_COOKIE);
	if (sessionId === undefined) {
		return SIGNED_OUT;
	}
	const result = await useCase.execute({
		sessionId,
		challengeId: cookies.get(CHALLENGE_COOKIE),
		code,
		...ipOf(context),
	});
	if (result.status === "signed-out") {
		return SIGNED_OUT;
	}
	if (result.status !== "passed") {
		return { status: result.status, code };
	}
	clearCookie(cookies, CHALLENGE_COOKIE);
	return { status: "passed", redirectTo: nextPage(field(form, NEXT_FIELD)) };
}

/**
 * Asks to move the account to the typed address: once the code is sent, the browser holds the
 * challenge and goes to type it; otherwise the form shows why, with what was typed.
 */
export async function handleEmailChangeRequest(
	useCase: Pick<RequestEmailChange, "execute">,
	form: FormData,
	context: HandlerContext,
): Promise<EmailChangeAnswer> {
	const email = field(form, "email");
	if (!fromAppHost(context)) {
		return { status: "refused", email };
	}
	const sessionId = context.cookies.get(SESSION_COOKIE);
	if (sessionId === undefined) {
		return SIGNED_OUT;
	}
	const result = await useCase.execute({ sessionId, email, ...ipOf(context) });
	if (result.status === "signed-out") {
		return SIGNED_OUT;
	}
	if (result.status !== "sent") {
		return { status: result.status, email };
	}
	setChallengeCookie(context.cookies, result.challengeId);
	return { status: "sent", redirectTo: EMAIL_CHANGE_CODE_PAGE };
}

/**
 * Completes the change with the code the new address got: the browser drops the challenge and goes
 * back to the settings page, which says the address changed.
 */
export async function handleEmailChangeCode(
	useCase: Pick<CompleteEmailChange, "execute">,
	form: FormData,
	context: HandlerContext,
): Promise<CodeFormState | Redirect<"changed" | "signed-out">> {
	const code = field(form, "code");
	if (!fromAppHost(context)) {
		return { status: "refused", code };
	}
	const { cookies } = context;
	const sessionId = cookies.get(SESSION_COOKIE);
	if (sessionId === undefined) {
		return SIGNED_OUT;
	}
	const result = await useCase.execute({
		sessionId,
		challengeId: cookies.get(CHALLENGE_COOKIE),
		code,
		...ipOf(context),
	});
	if (result.status === "signed-out") {
		return SIGNED_OUT;
	}
	if (result.status !== "changed") {
		return { status: result.status, code };
	}
	clearCookie(cookies, CHALLENGE_COOKIE);
	return { status: "changed", redirectTo: EMAIL_CHANGED_PAGE };
}

/**
 * Where a settings code page sends a browser instead of showing it: back to the settings page when
 * it holds no challenge to type a code for.
 */
export function settingsCodePageRedirect(cookies: Pick<CookieJar, "get">): string | undefined {
	return cookies.get(CHALLENGE_COOKIE) === undefined ? SETTINGS_PAGE : undefined;
}
