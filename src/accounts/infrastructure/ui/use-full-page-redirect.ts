"use client";

import { useEffect } from "react";

/**
 * Follows a Server Action's answer to another page with a full page load. A `redirect()` in the
 * action would have Next.js fetch the next page on the server and swap it in without one, and that
 * fetch can miss the app host's rewrite, so `/` came back as the site's home page
 * (docs/FOOTGUNS.md). Without JavaScript the action still redirects, with a plain 303.
 */
export function useFullPageRedirect(state: object): void {
	const to =
		"redirectTo" in state && typeof state.redirectTo === "string"
			? state.redirectTo
			: undefined;
	useEffect(() => {
		if (to !== undefined) {
			window.location.assign(to);
		}
	}, [to]);
}
