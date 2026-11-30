import { useCallback, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { TextArea } from "@/shared/ui/text-area";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { ContentOf } from "../../../domain/qr-content";
import type { ContentFormProps } from "./content-form";
import { tooLongError } from "./too-long-error";

/** The most an email's message may hold, as the design system sets. */
const MAX_MESSAGE_LENGTH = 500;

type TextKey = "to" | "subject" | "message";

/** Changes one of the email's fields, keeping the others. */
function useEmailField(
	content: ContentOf<"email">,
	onChange: (content: ContentOf<"email">) => void,
	key: TextKey,
) {
	return useCallback(
		(value: string) => {
			onChange({ ...content, [key]: value });
		},
		[onChange, content, key],
	);
}

/** The recipient. "kaixo@kode" is an address on its way until ".eus": only call it wrong once left. */
function RecipientField({
	value,
	onChange,
	result,
}: {
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly result: DesignQrCodeResult;
}) {
	const [left, setLeft] = useState(false);
	const leaveField = useCallback(() => {
		setLeft(true);
	}, []);
	const refused =
		result.status === "invalid" && result.problems.some((problem) => problem.field === "to");
	return (
		<TextField
			id="email-to"
			label={m.form_email_to_label()}
			type="email"
			inputMode="email"
			autoComplete="email"
			value={value}
			onChange={onChange}
			onBlur={leaveField}
			placeholder={m.form_email_to_placeholder()}
			{...(refused && left
				? { error: m.form_common_email_invalid() }
				: { hint: m.form_email_to_hint() })}
		/>
	);
}

/**
 * E-maila: the recipient, an optional subject and an optional message. A code over the byte limit
 * is told under the message, or under the subject when the message is empty.
 */
export function EmailForm({ content, onChange, result }: ContentFormProps<"email">) {
	const changeTo = useEmailField(content, onChange, "to");
	const changeSubject = useEmailField(content, onChange, "subject");
	const changeMessage = useEmailField(content, onChange, "message");
	const messageEmpty = content.message.trim() === "";
	return (
		<>
			<div className="grid gap-space-5 min-[480px]:grid-cols-2">
				<RecipientField value={content.to} onChange={changeTo} result={result} />
				<TextField
					id="email-subject"
					label={m.form_email_subject_label()}
					optional
					value={content.subject}
					onChange={changeSubject}
					placeholder={m.form_email_subject_placeholder()}
					hint={m.form_email_subject_hint()}
					error={
						messageEmpty
							? tooLongError(result, m.form_email_subject_too_long)
							: undefined
					}
				/>
			</div>
			<TextArea
				id="email-message"
				label={m.form_common_message_label()}
				optional
				value={content.message}
				onChange={changeMessage}
				maxLength={MAX_MESSAGE_LENGTH}
				placeholder={m.form_email_message_placeholder()}
				hint={m.form_email_message_hint()}
				error={
					messageEmpty ? undefined : tooLongError(result, m.form_common_message_too_long)
				}
			/>
		</>
	);
}
