import { useSyncExternalStore } from "react";

function readTimeZone(): string {
	return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function serverTimeZone(): string {
	return "";
}

function subscribe(): () => void {
	// A browser's time zone doesn't change while the page is open in any way it announces.
	return () => {
		// Nothing to stop listening to.
	};
}

/** The browser's IANA time zone ("Europe/Madrid"); empty while rendering on the server. */
export function useTimeZone(): string {
	return useSyncExternalStore(subscribe, readTimeZone, serverTimeZone);
}
