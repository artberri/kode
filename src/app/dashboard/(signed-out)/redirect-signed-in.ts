import { redirect } from "next/navigation";

import { CurrentSession } from "@/accounts/application/current-session";
import { signedOutPageRedirect } from "@/accounts/infrastructure/web/session-handlers";

import { requestContainer } from "../container";
import { cookieJar } from "../request-context";

/** Sends a browser already signed in from the sign-up or sign-in page to the dashboard. */
export async function redirectSignedIn(): Promise<void> {
	// Cookies first: reading them makes the page dynamic, so the build never runs this to prerender it.
	const cookies = await cookieJar();
	const to = await signedOutPageRedirect(requestContainer().get(CurrentSession), cookies);
	if (to !== undefined) {
		redirect(to);
	}
}
