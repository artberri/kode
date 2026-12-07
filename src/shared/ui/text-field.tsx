import { type ChangeEvent, type HTMLInputTypeAttribute, type ReactNode, useCallback } from "react";

import { FieldMessage, pickMessage } from "./field-message";
import { OptionalMark } from "./optional-mark";

export interface TextFieldProps {
	readonly id: string;
	/** What a form posts its value under. */
	readonly name?: string;
	readonly label: ReactNode;
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly onBlur?: () => void;
	/** Adds " (aukerakoa)" to the label. Mark the optional fields, never the required ones. */
	readonly optional?: boolean;
	/** What it holds, so phones show the right keyboard. Default "text". */
	readonly type?: Extract<HTMLInputTypeAttribute, "text" | "email" | "tel">;
	readonly inputMode?: "text" | "email" | "tel" | "url" | "numeric" | "decimal";
	/** What the browser may fill it with: "email", "given-name"… */
	readonly autoComplete?: string;
	/** An ink chip before the input ("instagram.com/"); visual only, so say the whole value in `hint` or `success`. */
	readonly prefix?: string;
	/** An example of what to type, never the label. */
	readonly placeholder?: string;
	/** Caps the text and shows an "n/max" counter. */
	readonly maxLength?: number;
	/** Neutral help under the field; when disabled, say why. */
	readonly hint?: string | undefined;
	/** Confirms what will be used, with a check. Wins over `hint`. */
	readonly success?: string | undefined;
	/** Says what is wrong; turns the border danger and is announced. Wins over everything else. */
	readonly error?: string | undefined;
	/** Greys the field out but keeps its text, so the layout doesn't jump. */
	readonly disabled?: boolean;
	readonly className?: string;
}

const BOX =
	"flex items-center gap-space-2 rounded-pill border-firm bg-surface py-1.5 pr-1.5 " +
	"focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-violet " +
	"has-disabled:border-dashed has-disabled:border-line-strong";

/** The input itself stops at `maxLength`, so the counter is a visual aid only. */
function Counter({ length, max }: { readonly length: number; readonly max: number }) {
	return (
		<span
			aria-hidden="true"
			className="pr-3 text-caption font-normal text-ink-subtle tabular-nums"
		>
			{`${String(length)}/${String(max)}`}
		</span>
	);
}

/** "instagram.com/" on an ink chip: the label and the message say the whole value. */
function Prefix({ text }: { readonly text: string }) {
	return (
		<span
			aria-hidden="true"
			className="flex-none rounded-pill bg-ink px-3.5 py-2 text-small font-bold text-on-ink"
		>
			{text}
		</span>
	);
}

type InputProps = Omit<
	TextFieldProps,
	"label" | "optional" | "hint" | "success" | "error" | "className"
> & {
	readonly invalid: boolean;
	readonly messageId: string | undefined;
};

/** The pill: an optional prefix, the input and, with `maxLength`, the counter. */
function InputBox({
	id,
	name,
	value,
	onChange,
	onBlur,
	type = "text",
	inputMode,
	autoComplete,
	prefix,
	placeholder,
	maxLength,
	disabled = false,
	invalid,
	messageId,
}: InputProps) {
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			onChange(event.target.value);
		},
		[onChange],
	);
	return (
		<div
			className={`${BOX} ${prefix === undefined ? "pl-3.5" : "pl-1.5"} ${invalid ? "border-danger" : "border-ink"}`}
		>
			{prefix !== undefined && <Prefix text={prefix} />}
			<input
				id={id}
				name={name}
				type={type}
				inputMode={inputMode}
				autoComplete={autoComplete}
				value={value}
				placeholder={placeholder}
				maxLength={maxLength}
				onChange={handleChange}
				onBlur={onBlur}
				disabled={disabled}
				aria-invalid={invalid ? true : undefined}
				aria-describedby={messageId}
				className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-lg text-ink placeholder:text-ink-subtle focus-visible:outline-none disabled:cursor-not-allowed disabled:text-ink-subtle"
			/>
			{maxLength !== undefined && <Counter length={value.length} max={maxLength} />}
		</div>
	);
}

/**
 * A single-line pill input with a visible label and, with `maxLength`, a character counter. One
 * message shows: error, success or hint.
 */
export function TextField({
	id,
	label,
	optional = false,
	hint,
	success,
	error,
	className,
	...input
}: TextFieldProps) {
	const shown = pickMessage(error, success, hint);
	const messageId = `${id}-message`;
	return (
		<div className={["flex flex-col gap-space-3", className].filter(Boolean).join(" ")}>
			<label htmlFor={id} className="text-label">
				{label}
				{optional && <OptionalMark />}
			</label>
			<InputBox
				id={id}
				{...input}
				invalid={shown?.tone === "error"}
				messageId={shown === undefined ? undefined : messageId}
			/>
			{shown !== undefined && <FieldMessage id={messageId} message={shown} />}
		</div>
	);
}
