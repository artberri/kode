import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { TextArea } from "@/shared/ui/text-area";

import type { ContentFormProps } from "./content-form";
import { tooLongError } from "./too-long-error";

/** The most a text may hold, as the design system sets for free text. */
const MAX_TEXT_LENGTH = 500;

/** Testua: the text the code holds, as typed. */
export function TextForm({ content, onChange, result }: ContentFormProps<"text">) {
	const changeText = useCallback(
		(text: string) => {
			onChange({ type: "text", text });
		},
		[onChange],
	);
	return (
		<TextArea
			id="text"
			label="Zure testua"
			value={content.text}
			onChange={changeText}
			maxLength={MAX_TEXT_LENGTH}
			hint="Testua bera gordetzen da QRan: ez du ezer irekitzen."
			error={tooLongError(result, m.form_text_too_long)}
		/>
	);
}
