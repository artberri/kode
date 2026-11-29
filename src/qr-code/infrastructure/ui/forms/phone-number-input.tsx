import { type ReactNode, useCallback, useMemo, useState } from "react";

import { PhoneField } from "@/shared/ui/phone-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import { defaultCountry } from "../../../domain/default-country";
import { splitInternational, type InvalidPhoneReason } from "../../../domain/phone-number";
import { countryOptions } from "../country-options";
import { useBrowserLanguages } from "../use-browser-languages";

const EXAMPLE = "Adibidez: 600 112 233";

const ERRORS: Record<InvalidPhoneReason, string> = {
	characters: `Zenbakiak eta + bakarrik. ${EXAMPLE}`,
	"too-short": `Zenbaki laburregia da. ${EXAMPLE}`,
	"too-long": `Zenbaki luzeegia da: gehienez 15 zifra, aurrezenbakia barne. ${EXAMPLE}`,
	"calling-code": "Aurrezenbaki hori ez dugu ezagutzen. Adibidez: +34 600 112 233",
};

/** Reasons a number still being typed has on its way to a good one: wait until the field is left. */
const HALF_TYPED: ReadonlySet<InvalidPhoneReason> = new Set(["too-short", "calling-code"]);

type FieldMessages =
	| { readonly hint: string }
	| { readonly success: string }
	| { readonly error: string };

function fieldMessages(
	result: DesignQrCodeResult,
	success: string | undefined,
	left: boolean,
): FieldMessages {
	if (success !== undefined) {
		return { success };
	}
	const problem =
		result.status === "invalid"
			? result.problems.find((candidate) => candidate.field === "number")
			: undefined;
	if (problem?.field !== "number") {
		return { hint: "Herrialdea zure nabigatzailearen hizkuntzatik hartu dugu; alda dezakezu." };
	}
	return HALF_TYPED.has(problem.reason) && !left
		? { hint: EXAMPLE }
		: { error: ERRORS[problem.reason] };
}

/** A country and a number, as the types that call or write to one hold them. */
export interface PhoneNumberValue {
	/** ISO 3166-1 alpha-2; empty until people type, when the browser's default fills it. */
	readonly country: string;
	readonly number: string;
}

export interface PhoneNumberInputProps {
	readonly id: string;
	readonly label: ReactNode;
	readonly value: PhoneNumberValue;
	readonly onChange: (value: PhoneNumberValue) => void;
	readonly result: DesignQrCodeResult;
	/** What the code will do with the number, once it is valid. */
	readonly success: string | undefined;
}

/**
 * The number field of every phone type, with a country chip that starts on the browser's country
 * and a country taken from a pasted prefix.
 */
export function PhoneNumberInput({
	id,
	label,
	value,
	onChange,
	result,
	success,
}: PhoneNumberInputProps) {
	const languages = useBrowserLanguages();
	const fallback = useMemo(() => defaultCountry(languages), [languages]);
	const country = value.country === "" ? fallback : value.country;
	const countries = useMemo(() => countryOptions(fallback), [fallback]);
	const [left, setLeft] = useState(false);
	const leaveField = useCallback(() => {
		setLeft(true);
	}, []);
	const changeNumber = useCallback(
		(number: string) => {
			onChange({ country, number, ...splitInternational(number, country) });
		},
		[onChange, country],
	);
	const changeCountry = useCallback(
		(code: string) => {
			onChange({ country: code, number: value.number });
		},
		[onChange, value.number],
	);
	return (
		<PhoneField
			id={id}
			label={label}
			value={value.number}
			onChange={changeNumber}
			onBlur={leaveField}
			countries={countries}
			country={country}
			onCountryChange={changeCountry}
			{...fieldMessages(result, success, left)}
		/>
	);
}
