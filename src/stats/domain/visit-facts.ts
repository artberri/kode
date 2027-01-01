import { LONG_TEXT_MAX, SHORT_TEXT_MAX, cut } from "./text";

/** The primary tag of the first `Accept-Language` entry (`eu`), or empty when there is none. */
export function languageOf(acceptLanguage: string | null): string {
	const first = acceptLanguage?.split(",")[0]?.split(";")[0]?.trim().toLowerCase() ?? "";
	const primary = /^([a-z]{2,3})(?:-[a-z0-9-]+)?$/u.exec(first)?.[1];
	return cut(primary ?? "", SHORT_TEXT_MAX);
}

/** The referrer's host, lowercased and without `www.`: its path and query are never kept. */
export function referrerHostOf(referer: string | null): string {
	if (referer === null) {
		return "";
	}
	try {
		const url = new URL(referer);
		if (url.protocol !== "http:" && url.protocol !== "https:") {
			return "";
		}
		return cut(url.hostname.toLowerCase().replace(/^www\./u, ""), LONG_TEXT_MAX);
	} catch {
		return "";
	}
}

/** The `utm_*` of the visited address, each lowercased and cut; empty when it has none. */
export interface Campaign {
	readonly source: string;
	readonly medium: string;
	readonly campaign: string;
}

export function campaignOf(address: string): Campaign {
	let params: URLSearchParams;
	try {
		params = new URL(address).searchParams;
	} catch {
		params = new URLSearchParams();
	}
	const value = (name: string) =>
		cut(params.get(name)?.trim().toLowerCase() ?? "", LONG_TEXT_MAX);
	return {
		source: value("utm_source"),
		medium: value("utm_medium"),
		campaign: value("utm_campaign"),
	};
}

/** The region with its country (`ES-PV`), or empty when either is missing. */
export function regionOf(country?: string, regionCode?: string): string {
	if (country === undefined || country === "" || regionCode === undefined || regionCode === "") {
		return "";
	}
	return cut(`${country}-${regionCode}`.toUpperCase(), SHORT_TEXT_MAX);
}

/** The country code, or empty. */
export function countryOf(country: string | undefined): string {
	return cut(country?.toUpperCase() ?? "", SHORT_TEXT_MAX);
}
