import { type ChangeEvent, type ReactNode, useCallback } from "react";

import { FieldMessage, pickMessage } from "./field-message";

export interface DateTimeFieldProps {
	readonly id: string;
	readonly label: ReactNode;
	/** `YYYY-MM-DDTHH:mm` in local time, or `YYYY-MM-DD` when `allDay`. */
	readonly value: string;
	readonly onChange: (value: string) => void;
	/** Asks for a date only. */
	readonly allDay?: boolean;
	/** The earliest the picker offers, in the same form as `value`. */
	readonly min?: string | undefined;
	readonly max?: string | undefined;
	/** Adds " (aukerakoa)" to the label. Mark the optional fields, never the required ones. */
	readonly optional?: boolean;
	/** Neutral help under the field. */
	readonly hint?: string | undefined;
	/** Confirms what will be used, with a check. Wins over `hint`. */
	readonly success?: string | undefined;
	/** Says what is wrong; turns the border danger and is announced. Wins over everything else. */
	readonly error?: string | undefined;
	readonly className?: string;
}

const BOX =
	"flex items-center rounded-pill border-firm bg-surface py-1.5 pr-1.5 pl-3.5 " +
	"focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-violet";

/**
 * A date and time in the same pill as the other fields, with the browser's own picker: a
 * `datetime-local` input, or a `date` one with `allDay`. One message shows: error, success or hint.
 */
export function DateTimeField({
	id,
	label,
	value,
	onChange,
	allDay = false,
	min,
	max,
	optional = false,
	hint,
	success,
	error,
	className,
}: DateTimeFieldProps) {
	const shown = pickMessage(error, success, hint);
	const messageId = `${id}-message`;
	const invalid = shown?.tone === "error";
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			onChange(event.target.value);
		},
		[onChange],
	);
	return (
		<div className={["flex flex-col gap-space-3", className].filter(Boolean).join(" ")}>
			<label htmlFor={id} className="text-label">
				{label}
				{optional && (
					<span className="text-small font-medium text-ink-muted"> (aukerakoa)</span>
				)}
			</label>
			<div className={`${BOX} ${invalid ? "border-danger" : "border-ink"}`}>
				<input
					id={id}
					type={allDay ? "date" : "datetime-local"}
					value={value}
					min={min}
					max={max}
					onChange={handleChange}
					aria-invalid={invalid ? true : undefined}
					aria-describedby={shown === undefined ? undefined : messageId}
					className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-lg text-ink focus-visible:outline-none"
				/>
			</div>
			{shown !== undefined && <FieldMessage id={messageId} message={shown} />}
		</div>
	);
}
