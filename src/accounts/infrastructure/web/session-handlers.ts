import { setContextAccountId } from "@/shared/observability";

import type { CurrentSession, CurrentSessionResult } from "../../application/current-session";
import type { DeleteAccount } from "../../application/delete-account";
import type { SignOut } from "../../application/sign-out";
import { CHALLENGE_COOKIE, clearCookie, type CookieJar, SESSION_COOKIE } from "./cookie-jar";
import { DASHBOARD_PAGE, SIGN_IN_PAGE } from "./paths";
import type { DeleteAccountAnswer } from "./settings-handlers";
import { fromAppHost, type HandlerContext, type Redirect } from "./sign-in-handlers";

// What the signed-in pages, the sign-out form and the delete form need from the browser's session.
// Only the server imports this module: it sets the log context, which needs `node:async_hooks`. Reading it
// renews it in the store, as `CurrentSession` says; the cookie stays as sign-in set it, and Server
// Components couldn't change it anyway.

/** Who the browser is signed in as, or nothing without a session cookie or a live session. */
async function sessionOf(
	useCase: Pick<CurrentSession, "execute">,
	cookies: Pick<CookieJar, "get">,
): Promise<CurrentSessionResult | undefined> {
	const sessionId = cookies.get(SESSION_COOKIE);
	return sessionId === undefined ? undefined : await useCase.execute(sessionId);
}

/** A signed-in page's check: who the browser is signed in as, or the sign-in page for it to go to. */
export async function guardDashboard(
	useCase: Pick<CurrentSession, "execute">,
	cookies: Pick<CookieJar, "get">,
): Promise<
	| { readonly status: "signed-in"; readonly session: CurrentSessionResult }
	| Redirect<"signed-out">
> {
	const session = await sessionOf(useCase, cookies);
	return session === undefined
		? { status: "signed-out", redirectTo: SIGN_IN_PAGE }
		: { status: "signed-in", session };
}

/** Where the sign-up and sign-in pages send a browser already signed in: to the dashboard. */
export async function signedOutPageRedirect(
	useCase: Pick<CurrentSession, "execute">,
	cookies: Pick<CookieJar, "get">,
): Promise<string | undefined> {
	return (await sessionOf(useCase, cookies)) === undefined ? undefined : DASHBOARD_PAGE;
}

/**
 * Signs the browser out: ends its session, if it still has one, clears the cookie and goes to the
 * sign-in page. It reads the session first, so the sign-out's log line carries the account's id.
 * Run it inside `runWithContext`.
 */
export async function handleSignOut(
	currentSession: Pick<CurrentSession, "execute">,
	signOut: Pick<SignOut, "execute">,
	context: HandlerContext,
): Promise<{ readonly status: "refused" } | Redirect<"signed-out">> {
	if (!fromAppHost(context)) {
		return { status: "refused" };
	}
	const { cookies } = context;
	const sessionId = cookies.get(SESSION_COOKIE);
	if (sessionId !== undefined) {
		const session = await currentSession.execute(sessionId);
		if (session !== undefined) {
			setContextAccountId(session.accountId);
		}
		await signOut.execute(sessionId);
		clearCookie(cookies, SESSION_COOKIE);
	}
	return { status: "signed-out", redirectTo: SIGN_IN_PAGE };
}

/**
 * Deletes the account once its address is typed to confirm: the browser drops its session and any
 * challenge, and goes to the site's home page, `siteHome`. It reads the session first, so the
 * deletion's log line carries the account's id. Run it inside `runWithContext`.
 */
export async function handleDeleteAccount(
	useCases: {
		readonly currentSession: Pick<CurrentSession, "execute">;
		readonly deleteAccount: Pick<DeleteAccount, "execute">;
	},
	form: FormData,
	siteHome: string,
	context: HandlerContext,
): Promise<DeleteAccountAnswer> {
	const value = form.get("email");
	const email = typeof value === "string" ? value : "";
	if (!fromAppHost(context)) {
		return { status: "refused", email };
	}
	const { cookies } = context;
	const sessionId = cookies.get(SESSION_COOKIE);
	const session =
		sessionId === undefined ? undefined : await useCases.currentSession.execute(sessionId);
	if (sessionId === undefined || session === undefined) {
		return { status: "signed-out", redirectTo: SIGN_IN_PAGE };
	}
	setContextAccountId(session.accountId);
	const result = await useCases.deleteAccount.execute({ sessionId, email });
	if (result.status === "signed-out") {
		return { status: "signed-out", redirectTo: SIGN_IN_PAGE };
	}
	if (result.status !== "deleted") {
		return { status: result.status, email };
	}
	clearCookie(cookies, SESSION_COOKIE);
	clearCookie(cookies, CHALLENGE_COOKIE);
	return { status: "deleted", redirectTo: siteHome };
}
