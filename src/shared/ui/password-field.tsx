import { type ChangeEvent, type ReactNode, useCallback, useState } from "react";

import { m } from "../i18n/paraglide/messages";
import { FieldMessage, pickMessage } from "./field-message";
import { OptionalMark } from "./optional-mark";

export interface PasswordFieldProps {
	readonly id: string;
	readonly label: ReactNode;
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly onBlur?: () => void;
	/** Adds " (aukerakoa)" to the label. Mark the optional fields, never the required ones. */
	readonly optional?: boolean;
	/** Default "off": it's someone else's password being typed in, not a sign-in. */
	readonly autoComplete?: string;
	readonly placeholder?: string;
	/** Say where the password goes. */
	readonly hint?: string | undefined;
	/** Confirms what will be used, with a check. Wins over `hint`. */
	readonly success?: string | undefined;
	/** Says what is wrong; turns the border danger and is announced. Wins over everything else. */
	readonly error?: string | undefined;
	readonly className?: string;
}

const BOX =
	"flex items-center gap-space-2 rounded-pill border-firm bg-surface py-1.5 pr-1.5 pl-3.5 " +
	"focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-violet";

const TOGGLE =
	"min-h-10 flex-none cursor-pointer rounded-pill border-firm border-ink bg-surface-raised px-4 " +
	"text-small font-bold text-ink " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

type BoxProps = Pick<
	PasswordFieldProps,
	"id" | "value" | "onChange" | "onBlur" | "autoComplete" | "placeholder"
> & {
	readonly invalid: boolean;
	readonly messageId: string | undefined;
};

/** The pill: the input, and the toggle that shows or hides what it holds. */
function PasswordBox({
	id,
	value,
	onChange,
	onBlur,
	autoComplete = "off",
	placeholder,
	invalid,
	messageId,
}: BoxProps) {
	const [shown, setShown] = useState(false);
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			onChange(event.target.value);
		},
		[onChange],
	);
	const toggle = useCallback(() => {
		setShown((current) => !current);
	}, []);
	return (
		<div className={`${BOX} ${invalid ? "border-danger" : "border-ink"}`}>
			<input
				id={id}
				type={shown ? "text" : "password"}
				autoComplete={autoComplete}
				spellCheck={false}
				autoCapitalize="none"
				value={value}
				placeholder={placeholder}
				onChange={handleChange}
				onBlur={onBlur}
				aria-invalid={invalid ? true : undefined}
				aria-describedby={messageId}
				className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-lg text-ink placeholder:text-ink-subtle focus-visible:outline-none"
			/>
			<button
				type="button"
				aria-pressed={shown}
				aria-controls={id}
				onClick={toggle}
				className={TOGGLE}
			>
				{shown ? m.shared_password_field_hide() : m.shared_password_field_show()}
			</button>
		</div>
	);
}

/**
 * A password input, hidden by default, with an "Erakutsi" / "Ezkutatu" toggle inside the box. The
 * toggle is a button with `aria-pressed`. One message shows: error, success or hint.
 */
export function PasswordField({
	id,
	label,
	optional = false,
	hint,
	success,
	error,
	className,
	...box
}: PasswordFieldProps) {
	const message = pickMessage(error, success, hint);
	const messageId = `${id}-message`;
	return (
		<div className={["flex flex-col gap-space-3", className].filter(Boolean).join(" ")}>
			<label htmlFor={id} className="text-label">
				{label}
				{optional && <OptionalMark />}
			</label>
			<PasswordBox
				id={id}
				{...box}
				invalid={message?.tone === "error"}
				messageId={message === undefined ? undefined : messageId}
			/>
			{message !== undefined && <FieldMessage id={messageId} message={message} />}
		</div>
	);
}
