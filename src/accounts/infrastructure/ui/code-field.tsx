import { type ChangeEvent, useCallback } from "react";

import { FieldMessage, pickMessage } from "@/shared/ui/field-message";

export interface CodeFieldProps {
	readonly label: string;
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly placeholder: string;
	/** A line under the field on how to type the code; none on the settings page's code pages. */
	readonly hint?: string | undefined;
	readonly error?: string | undefined;
}

// TextField's pill, with the code set large and centred in the display face, as the code page's
// artboard draws it. Kept here until another page needs a code field.
const BOX =
	"flex items-center rounded-pill border-firm bg-surface p-1.5 " +
	"focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-violet";

/**
 * The emailed code: the numeric keyboard, the code the phone offers from the email, and whatever is
 * pasted, spaces and dashes included, which the server strips.
 */
export function CodeField({ label, value, onChange, placeholder, hint, error }: CodeFieldProps) {
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			onChange(event.target.value);
		},
		[onChange],
	);
	const message = pickMessage(error, undefined, hint);
	const invalid = message?.tone === "error";
	return (
		<div className="flex flex-col gap-space-3">
			<label htmlFor="code" className="text-label">
				{label}
			</label>
			<div className={`${BOX} ${invalid ? "border-danger" : "border-ink"}`}>
				<input
					id="code"
					name="code"
					type="text"
					inputMode="numeric"
					autoComplete="one-time-code"
					placeholder={placeholder}
					value={value}
					onChange={handleChange}
					aria-invalid={invalid ? true : undefined}
					aria-describedby={message === undefined ? undefined : "code-message"}
					className="min-w-0 flex-1 bg-transparent px-2 py-2 text-center font-display text-[26px] font-bold tracking-[0.18em] text-ink placeholder:text-ink-subtle focus-visible:outline-none"
				/>
			</div>
			{message !== undefined && <FieldMessage id="code-message" message={message} />}
		</div>
	);
}
