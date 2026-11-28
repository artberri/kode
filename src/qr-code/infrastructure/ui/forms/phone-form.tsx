import { useCallback, useMemo, useState } from "react";

import { PhoneField } from "@/shared/ui/phone-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import { defaultCountry } from "../../../domain/default-country";
import { splitInternational, type InvalidPhoneReason } from "../../../domain/phone-number";
import { countryOptions } from "../country-options";
import { useBrowserLanguages } from "../use-browser-languages";
import type { ContentFormProps } from "./content-form";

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

function fieldMessages(result: DesignQrCodeResult, left: boolean): FieldMessages {
	if (result.status === "ready" && result.encoded.type === "phone") {
		return { success: `Zenbaki honetara deituko du: ${result.encoded.number}` };
	}
	const problem = result.status === "invalid" ? result.problems[0] : undefined;
	if (problem?.field !== "number") {
		return { hint: "Herrialdea zure nabigatzailearen hizkuntzatik hartu dugu; alda dezakezu." };
	}
	return HALF_TYPED.has(problem.reason) && !left
		? { hint: EXAMPLE }
		: { error: ERRORS[problem.reason] };
}

/** Telefonoa: the number, with a country chip that starts on the browser's country. */
export function PhoneForm({ content, onChange, result }: ContentFormProps<"phone">) {
	const languages = useBrowserLanguages();
	const fallback = useMemo(() => defaultCountry(languages), [languages]);
	const country = content.country === "" ? fallback : content.country;
	const countries = useMemo(() => countryOptions(fallback), [fallback]);
	const [left, setLeft] = useState(false);
	const leaveField = useCallback(() => {
		setLeft(true);
	}, []);
	const changeNumber = useCallback(
		(number: string) => {
			onChange({ type: "phone", country, number, ...splitInternational(number, country) });
		},
		[onChange, country],
	);
	const changeCountry = useCallback(
		(code: string) => {
			onChange({ type: "phone", country: code, number: content.number });
		},
		[onChange, content.number],
	);
	return (
		<PhoneField
			id="phone"
			label="Telefono-zenbakia"
			value={content.number}
			onChange={changeNumber}
			onBlur={leaveField}
			countries={countries}
			country={country}
			onCountryChange={changeCountry}
			{...fieldMessages(result, left)}
		/>
	);
}
