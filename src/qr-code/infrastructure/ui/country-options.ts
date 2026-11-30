import { baseLocale } from "@/shared/i18n/paraglide/runtime";
import type { Country } from "@/shared/ui/phone-field";

import { callingCodeOf, COUNTRIES } from "../../domain/countries";

const NAMES = new Intl.DisplayNames([baseLocale], { type: "region" });
const COLLATOR = new Intl.Collator(baseLocale);

function optionOf(code: string): Country {
	return { code, name: NAMES.of(code) ?? code, dial: `+${callingCodeOf(code) ?? ""}` };
}

const BY_NAME: readonly Country[] = COUNTRIES.map((code) => optionOf(code)).toSorted((a, b) =>
	COLLATOR.compare(a.name, b.name),
);

/**
 * Every country, named in Basque by the browser, the default first and the rest in Basque
 * alphabetical order. A browser without Basque names gives English ones, or the bare code.
 */
export function countryOptions(first: string): readonly Country[] {
	const lead = BY_NAME.find((option) => option.code === first);
	return lead === undefined ? BY_NAME : [lead, ...BY_NAME.filter((option) => option !== lead)];
}
