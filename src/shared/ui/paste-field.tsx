"use client";

import { useCallback, useState, type ChangeEvent } from "react";

import { FieldMessage, type Message } from "./field-message";
import { SubmitButton } from "./submit-button";

export interface PasteFieldProps {
	readonly id: string;
	/** The name it posts its text under. */
	readonly name: string;
	readonly label: string;
	/** Keeps the label for screen readers only, where a heading already says what the field is for. */
	readonly labelHidden?: boolean;
	readonly placeholder?: string;
	/** The button's verb: "Laburtu". */
	readonly submitLabel: string;
	/** `lg` for a page that has nothing else yet; `md` (default) for a bar above a list. */
	readonly size?: "md" | "lg";
	/** What was typed before a post that came back with an error. */
	readonly defaultValue?: string;
	/** Says what is wrong; turns the border danger and is announced. */
	readonly error?: string | undefined;
	/**
	 * The post answered with another page, which is loading: the field keeps what was typed and
	 * the button stays pending until it shows. `useFullPageRedirect` says when.
	 */
	readonly leaving?: boolean;
	readonly className?: string;
}

const SIZES = {
	md: { box: "sm:py-1.5 sm:pr-1.5 sm:pl-2", input: "text-[17px]", button: "md" },
	lg: { box: "sm:py-2.5 sm:pr-2.5 sm:pl-3", input: "text-[20px]", button: "lg" },
} as const;

// Decoration only, as in `UrlField`: the field accepts links with or without the scheme.
const HTTPS_CHIP = (
	<span
		aria-hidden="true"
		className="flex-none rounded-pill bg-ink px-3 py-[7px] text-small font-bold text-on-ink"
	>
		https://
	</span>
);

/** The `https://` the chip already shows, as people paste or type it, once or more. */
const HTTPS = /^\s*(?:https:\/\/)+/iu;

/** Another scheme (`http://`), which stays as typed: the chip hides so it doesn't contradict it. */
const OTHER_SCHEME = /^\s*[a-z][a-z\d+.-]*:\/\//iu;

/** The text without the `https://` the chip shows. */
function withoutHttps(text: string): string {
	return text.replace(HTTPS, "");
}

/**
 * Keeps the chip and the text from both saying `https://`: drops it from the field as people paste
 * or type it, and hides the chip while the text has another scheme. Without JavaScript the text
 * posts as it is, and the server accepts it either way.
 */
function useSchemeChip(
	defaultValue: string | undefined,
	leaving: boolean,
): {
	readonly chip: boolean;
	/**
	 * The field's default: what the server sent back, without its `https://`. While the page
	 * leaves, what the field holds now, which React puts back when it empties the form.
	 */
	readonly shownDefault: string | undefined;
	readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
} {
	const [text, setText] = useState(() => withoutHttps(defaultValue ?? ""));
	const onChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		const field = event.target;
		const typed = withoutHttps(field.value);
		if (typed !== field.value) {
			field.value = typed;
		}
		setText(typed);
	}, []);
	const sent = defaultValue === undefined ? defaultValue : withoutHttps(defaultValue);
	return { chip: !OTHER_SCHEME.test(text), shownDefault: leaving ? text : sent, onChange };
}

/** The error under the field, if any. */
function errorMessage(error: string | undefined): Message | undefined {
	return error === undefined ? error : { tone: "error", text: error };
}

/** The pill: the chip and the field, then the button, which drops below the field on phones. */
function Pill({
	id,
	name,
	placeholder,
	submitLabel,
	size = "md",
	defaultValue,
	leaving = false,
	messageId,
}: Omit<PasteFieldProps, "label" | "labelHidden" | "error" | "className"> & {
	/** The error's id, when there is one: the field is then invalid, and described by it. */
	readonly messageId: string | undefined;
}) {
	const { chip, shownDefault, onChange } = useSchemeChip(defaultValue, leaving);
	// Whole class names, so Tailwind finds them.
	const border =
		messageId === undefined
			? { field: "border-ink", pill: "sm:border-ink" }
			: { field: "border-danger", pill: "sm:border-danger" };
	return (
		<div
			className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:rounded-pill sm:border-firm sm:bg-surface-raised ${SIZES[size].box} ${border.pill} sm:has-[input:focus-visible]:outline-focus sm:has-[input:focus-visible]:outline-offset-2 sm:has-[input:focus-visible]:outline-violet`}
		>
			<div
				className={`flex min-h-[52px] min-w-0 flex-1 items-center gap-2 rounded-pill border-firm bg-surface-raised py-1 pl-1.5 ${border.field} max-sm:focus-within:outline-focus max-sm:focus-within:outline-offset-2 max-sm:focus-within:outline-violet sm:min-h-0 sm:border-0 sm:p-0`}
			>
				{chip && HTTPS_CHIP}
				<input
					id={id}
					name={name}
					type="text"
					inputMode="url"
					autoComplete="url"
					autoCapitalize="none"
					spellCheck={false}
					defaultValue={shownDefault}
					onChange={onChange}
					placeholder={placeholder}
					aria-invalid={messageId === undefined ? undefined : true}
					aria-describedby={messageId}
					className={`min-w-0 flex-1 bg-transparent px-1.5 py-2 ${SIZES[size].input} text-ink placeholder:text-ink-subtle focus-visible:outline-none`}
				/>
			</div>
			<SubmitButton variant="secondary" size={SIZES[size].button} leaving={leaving}>
				{submitLabel}
			</SubmitButton>
		</div>
	);
}

/**
 * A link field with its submit button inside one pill, for pasting a long link and sending it at
 * once: the "https://" chip, the field and an ink button. On phones the button drops below the
 * field. It posts with its form, so it works without JavaScript; it must sit inside a form whose
 * `action` is a function, for `SubmitButton`.
 */
export function PasteField({
	id,
	label,
	labelHidden = false,
	error,
	className,
	...pill
}: PasteFieldProps) {
	const message = errorMessage(error);
	const messageId = message === undefined ? undefined : `${id}-message`;
	return (
		<div className={["flex flex-col gap-space-3", className].filter(Boolean).join(" ")}>
			<label htmlFor={id} className={labelHidden ? "sr-only" : "text-label"}>
				{label}
			</label>
			<Pill id={id} messageId={messageId} {...pill} />
			{message !== undefined && messageId !== undefined && (
				<FieldMessage id={messageId} message={message} />
			)}
		</div>
	);
}
