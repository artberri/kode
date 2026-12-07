import { redirect } from "next/navigation";
import { cache } from "react";

import { CurrentSession, type CurrentSessionResult } from "@/accounts/application/current-session";
import { guardDashboard } from "@/accounts/infrastructure/web/session-handlers";

import { requestContainer } from "../container";
import { cookieJar } from "../request-context";

/**
 * Who the browser is signed in as, or a redirect to the sign-in page. The layout calls it, and so
 * must every signed-in page or action that reads the account's data: a layout doesn't render again
 * on a client-side navigation, so its check alone can be stale. `cache` reads the session once
 * per request, however many call it.
 */
export const signedInSession = cache(async (): Promise<CurrentSessionResult> => {
	// Cookies first: reading them makes the page dynamic, so the build never runs this to prerender it.
	const cookies = await cookieJar();
	const result = await guardDashboard(requestContainer().get(CurrentSession), cookies);
	if (result.status === "signed-out") {
		redirect(result.redirectTo);
	}
	return result.session;
});
