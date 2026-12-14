"use client";

import { useEffect, useState } from "react";

/**
 * Follows a Server Action's answer to another page with a full page load. A `redirect()` in the
 * action would have Next.js fetch the next page on the server and swap it in without one, and that
 * fetch can miss the app host's rewrite, so `/` came back as the site's home page
 * (docs/FOOTGUNS.md). Without JavaScript the action still redirects, with a plain 303.
 *
 * Returns whether the page is leaving: the answer named another page, which is loading. Until it
 * shows, a form keeps what was typed and its button pending (`SubmitButton`'s `leaving`). A page
 * the browser brings back with Back, from its back/forward cache, is no longer leaving, so its
 * form can be sent again; each new answer loads its page, even one it already named.
 */
export function useFullPageRedirect(state: object): boolean {
	const to =
		"redirectTo" in state && typeof state.redirectTo === "string"
			? state.redirectTo
			: undefined;
	const [restored, setRestored] = useState<object | undefined>();
	useEffect(() => {
		if (to !== undefined) {
			window.location.assign(to);
		}
		const comeBack = (event: PageTransitionEvent) => {
			if (event.persisted) {
				setRestored(state);
			}
		};
		window.addEventListener("pageshow", comeBack);
		return () => {
			window.removeEventListener("pageshow", comeBack);
		};
	}, [state, to]);
	return to !== undefined && restored !== state;
}
