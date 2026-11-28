import { useSyncExternalStore } from "react";

const NONE: readonly string[] = [];

/** The last `navigator.languages` read, kept so React sees the same array until it changes. */
const last: { key: string; languages: readonly string[] } = { key: "", languages: NONE };

function readLanguages(): readonly string[] {
	const languages = navigator.languages;
	const key = languages.join(",");
	if (key !== last.key) {
		last.key = key;
		last.languages = [...languages];
	}
	return last.languages;
}

function serverLanguages(): readonly string[] {
	return NONE;
}

function subscribe(onChange: () => void): () => void {
	globalThis.addEventListener("languagechange", onChange);
	return () => {
		globalThis.removeEventListener("languagechange", onChange);
	};
}

/** The browser's languages, in order of preference; none while rendering on the server. */
export function useBrowserLanguages(): readonly string[] {
	return useSyncExternalStore(subscribe, readLanguages, serverLanguages);
}
