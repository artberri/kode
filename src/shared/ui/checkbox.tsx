import { type ChangeEvent, type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";

import { FieldMessage } from "./field-message";
import { Icon } from "./icon";

export interface CheckboxProps {
	readonly id: string;
	/** What a form posts it under: "on" when ticked, nothing when not. */
	readonly name?: string;
	/** What ticking it says is true, in the first person: "Erabilera-baldintzak onartzen ditut". It may hold links. */
	readonly children: ReactNode;
	readonly checked: boolean;
	readonly onChange: (checked: boolean) => void;
	/** Marks a box the form can't be sent without, such as accepting the terms. */
	readonly required?: boolean;
	/** Says what is wrong; turns the box danger and is announced. */
	readonly error?: string | undefined;
	readonly disabled?: boolean;
	readonly className?: string;
}

const BOX =
	"flex size-6 flex-none cursor-pointer items-center justify-center rounded-xs border-firm " +
	"bg-surface text-ink peer-checked:bg-mint peer-focus-visible:outline-focus " +
	"peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violet " +
	"peer-disabled:cursor-not-allowed peer-disabled:border-dashed peer-disabled:border-line-strong";

const LABEL =
	"cursor-pointer pt-px text-body text-ink peer-disabled:cursor-not-allowed " +
	"peer-disabled:text-ink-subtle [&_a]:font-bold [&_a]:text-ink [&_a]:underline [&_a:hover]:text-violet";

/**
 * Puts the tick back after its form resets. React resets a form once its action resolves, and the
 * reset unticks a controlled checkbox without telling React, so the page would show a tick the
 * form no longer posts. A controlled text field doesn't need this: React restores its value.
 */
function useKeepCheckedOnReset(checked: boolean) {
	const input = useRef<HTMLInputElement>(null);
	useEffect(() => {
		const form = input.current?.form ?? undefined;
		// The reset event comes before the reset itself, so restore once it is done.
		const restore = () => {
			queueMicrotask(() => {
				if (input.current !== null) {
					input.current.checked = checked;
				}
			});
		};
		form?.addEventListener("reset", restore);
		return () => {
			form?.removeEventListener("reset", restore);
		};
	}, [checked]);
	return input;
}

/** The square people see and click: the input itself is visually hidden before it. */
function TickBox({
	id,
	checked,
	invalid,
}: {
	readonly id: string;
	readonly checked: boolean;
	readonly invalid: boolean;
}) {
	return (
		<label
			htmlFor={id}
			aria-hidden="true"
			className={`${BOX} ${invalid ? "border-danger" : "border-ink"}`}
		>
			{checked && <Icon name="check" size={16} />}
		</label>
	);
}

/**
 * A box to tick for one statement a person agrees to, such as accepting the terms, posted with
 * its form: unticked it is an empty ink square, ticked it fills `mint` with an ink check. Its label
 * may hold links, which open without ticking it. A setting that applies at once is a `Switch`.
 */
export function Checkbox({
	id,
	name,
	children,
	checked,
	onChange,
	required = false,
	error,
	disabled = false,
	className,
}: CheckboxProps) {
	const input = useKeepCheckedOnReset(checked);
	const messageId = `${id}-message`;
	const message = useMemo(
		() => (error === undefined ? undefined : ({ tone: "error", text: error } as const)),
		[error],
	);
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			onChange(event.target.checked);
		},
		[onChange],
	);
	return (
		<div className={["flex flex-col gap-space-2", className].filter(Boolean).join(" ")}>
			<div className="flex items-start gap-space-3">
				<input
					ref={input}
					id={id}
					name={name}
					type="checkbox"
					checked={checked}
					required={required}
					disabled={disabled}
					onChange={handleChange}
					aria-invalid={message === undefined ? undefined : true}
					aria-describedby={message === undefined ? undefined : messageId}
					className="peer sr-only"
				/>
				<TickBox id={id} checked={checked} invalid={message !== undefined} />
				<label htmlFor={id} className={LABEL}>
					{children}
				</label>
			</div>
			{message !== undefined && <FieldMessage id={messageId} message={message} />}
		</div>
	);
}
