import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { TextArea } from "@/shared/ui/text-area";

import type { ContentFormProps } from "./content-form";
import { PhoneNumberInput, type PhoneNumberValue } from "./phone-number-input";
import { tooLongError } from "./too-long-error";

/** The most a WhatsApp message may hold, as the design system sets. */
const MAX_MESSAGE_LENGTH = 300;

/** WhatsApp: the number to write to, and an optional message, written in the chat. */
export function WhatsAppForm({ content, onChange, result }: ContentFormProps<"whatsapp">) {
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
	const ready = result.status === "ready" && result.encoded.type === "whatsapp";
	return (
		<>
			<PhoneNumberInput
				id="whatsapp-number"
				label="WhatsApp zenbakia"
				value={content}
				onChange={changeNumber}
				result={result}
				success={
					ready
						? `WhatsApp-en txata irekiko du zenbaki honekin: ${result.encoded.number}`
						: undefined
				}
			/>
			<TextArea
				id="whatsapp-message"
				label="Mezua"
				optional
				value={content.message}
				onChange={changeMessage}
				maxLength={MAX_MESSAGE_LENGTH}
				placeholder="Kaixo! Mahai bat erreserbatu nahi nuke larunbaterako."
				hint="Mezua idatzita agertuko da; bidali aurretik alda daiteke."
				error={tooLongError(result, m.form_common_message_too_long)}
			/>
		</>
	);
}
