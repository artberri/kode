import { setContextAccountId } from "@/shared/observability";

import type { CurrentSession, CurrentSessionResult } from "../../application/current-session";
import type { SignOut } from "../../application/sign-out";
import { clearCookie, type CookieJar, SESSION_COOKIE } from "./cookie-jar";
import { DASHBOARD_PAGE, SIGN_IN_PAGE } from "./paths";
import { fromAppHost, type HandlerContext, type Redirect } from "./sign-in-handlers";

// What the signed-in pages and the sign-out form need from the browser's session. Reading it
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
