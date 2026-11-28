import { callingCodeOf } from "./countries";

const FALLBACK = "ES";

/** The country a language tag names, or the one it most likely means: "eu" → ES. */
function regionOf(tag: string): string | undefined {
	try {
		return new Intl.Locale(tag).maximize().region;
	} catch {
		// Not a language tag: nothing to learn from it.
		return undefined;
	}
}

/**
 * The country the phone field starts on: the region of the first browser language that names one
 * with a calling code, else Spain. The network is never asked.
 */
export function defaultCountry(languages: readonly string[]): string {
	for (const tag of languages) {
		const region = regionOf(tag);
		if (region !== undefined && callingCodeOf(region) !== undefined) {
			return region;
		}
	}
	return FALLBACK;
}
