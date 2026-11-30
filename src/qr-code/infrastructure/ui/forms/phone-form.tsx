import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";

import type { ContentFormProps } from "./content-form";
import { PhoneNumberInput, type PhoneNumberValue } from "./phone-number-input";

/** Telefonoa: the number, with a country chip that starts on the browser's country. */
export function PhoneForm({ content, onChange, result }: ContentFormProps<"phone">) {
	const changeNumber = useCallback(
		(value: PhoneNumberValue) => {
			onChange({ type: "phone", ...value });
		},
		[onChange],
	);
	const ready = result.status === "ready" && result.encoded.type === "phone";
	return (
		<PhoneNumberInput
			id="phone"
			label={m.form_common_phone_number_label()}
			value={content}
			onChange={changeNumber}
			result={result}
			success={ready ? m.form_phone_success({ number: result.encoded.number }) : undefined}
		/>
	);
}
