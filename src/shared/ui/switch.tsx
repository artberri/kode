import { type ChangeEvent, useCallback } from "react";

export interface SwitchProps {
	readonly id: string;
	/** What is true when the switch is on: "Sare ezkutua da", "Egun osoa". */
	readonly label: string;
	readonly checked: boolean;
	readonly onChange: (checked: boolean) => void;
	/** When people may not know whether to turn it on. */
	readonly hint?: string | undefined;
	readonly disabled?: boolean;
	readonly className?: string;
}

const TRACK =
	"relative h-[30px] w-[52px] flex-none rounded-pill border-firm border-ink bg-surface " +
	"peer-checked:bg-mint peer-focus-visible:outline-focus peer-focus-visible:outline-offset-2 " +
	"peer-focus-visible:outline-violet peer-disabled:border-dashed peer-disabled:border-line-strong";

const KNOB =
	"absolute top-[3px] left-[3px] size-[19px] rounded-full bg-ink transition-transform " +
	"duration-[120ms] ease-out motion-reduce:transition-none";

/**
 * An on/off switch for a setting that applies at once: a checkbox with `role="switch"`, so Space
 * toggles it and screen readers say on or off. Off is an empty track; on fills mint.
 */
export function Switch({
	id,
	label,
	checked,
	onChange,
	hint,
	disabled = false,
	className,
}: SwitchProps) {
	const hintId = `${id}-hint`;
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			onChange(event.target.checked);
		},
		[onChange],
	);
	return (
		<div className={["flex flex-col gap-space-3", className].filter(Boolean).join(" ")}>
			<label
				htmlFor={id}
				className="relative inline-flex min-h-11 cursor-pointer items-center gap-space-3 self-start font-bold text-ink has-disabled:cursor-not-allowed has-disabled:text-ink-subtle"
			>
				<input
					id={id}
					type="checkbox"
					role="switch"
					checked={checked}
					// Implied by the checkbox's checked, but the switch role asks for it.
					aria-checked={checked}
					disabled={disabled}
					onChange={handleChange}
					aria-describedby={hint === undefined ? undefined : hintId}
					className="peer sr-only"
				/>
				<span aria-hidden="true" className={TRACK}>
					<span className={`${KNOB} ${checked ? "translate-x-[22px]" : ""}`} />
				</span>
				{label}
			</label>
			{hint !== undefined && (
				<p id={hintId} className="m-0 text-small text-ink-muted">
					{hint}
				</p>
			)}
		</div>
	);
}
