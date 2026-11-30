import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { TextArea } from "@/shared/ui/text-area";

import type { ContentFormProps } from "./content-form";
import { PhoneNumberInput, type PhoneNumberValue } from "./phone-number-input";

/** The most an SMS message may hold: one message, as the design system sets. */
const MAX_MESSAGE_LENGTH = 160;

/** SMSa: the number to write to, and an optional message, written in the SMS. */
export function SmsForm({ content, onChange, result }: ContentFormProps<"sms">) {
	const changeNumber = useCallback(
		(value: PhoneNumberValue) => {
			onChange({ ...content, ...value });
		},
		[onChange, content],
	);
	const changeMessage = useCallback(
		(message: string) => {
			onChange({ ...content, message });
		},
		[onChange, content],
	);
	const ready = result.status === "ready" && result.encoded.type === "sms";
	// 160 characters and the number stay far under the byte limit, so the message has no error.
	return (
		<>
			<PhoneNumberInput
				id="sms-number"
				label={m.form_common_phone_number_label()}
				value={content}
				onChange={changeNumber}
				result={result}
				success={ready ? m.form_sms_success({ number: result.encoded.number }) : undefined}
			/>
			<TextArea
				id="sms-message"
				label={m.form_common_message_label()}
				optional
				value={content.message}
				onChange={changeMessage}
				maxLength={MAX_MESSAGE_LENGTH}
				placeholder={m.form_sms_message_placeholder()}
				hint={m.form_sms_message_hint()}
			/>
		</>
	);
}
