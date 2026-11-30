import { type ChangeEvent, type ReactNode, useCallback } from "react";

import { m } from "../i18n/paraglide/messages";
import { FieldMessage, pickMessage } from "./field-message";
import { Icon } from "./icon";

/** One country in the list. */
export interface Country {
	/** ISO 3166-1 alpha-2, shown on the chip: "ES". */
	readonly code: string;
	/** Basque name, from `Intl.DisplayNames`: "Espainia". */
	readonly name: string;
	/** Calling code with the plus: "+34". */
	readonly dial: string;
}

export interface PhoneFieldProps {
	readonly id: string;
	readonly label: ReactNode;
	/** The number without the country prefix, as typed. */
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly onBlur?: () => void;
	/** Every country to offer, the default first, then by Basque name. */
	readonly countries: readonly Country[];
	/** The selected country's `code`. */
	readonly country: string;
	readonly onCountryChange: (code: string) => void;
	readonly placeholder?: string;
	/** Neutral help. */
	readonly hint?: string | undefined;
	/** Confirms what will be used, with a check. Wins over `hint`. */
	readonly success?: string | undefined;
	/** Says what is wrong; turns the border danger and is announced. Wins over everything else. */
	readonly error?: string | undefined;
	readonly className?: string;
}

const BOX =
	"flex items-center gap-space-2 rounded-pill border-firm bg-surface py-1.5 pr-1.5 pl-2 " +
	"focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-violet";

const CHIP =
	"relative inline-flex min-h-9 flex-none items-center gap-1.5 rounded-pill bg-ink pr-3 pl-3.5 " +
	"text-small font-bold text-on-ink tabular-nums " +
	"has-focus-visible:outline-focus has-focus-visible:outline-offset-2 has-focus-visible:outline-violet";

/** "ES +34" on an ink chip, with the country list laid over it, invisible but focusable. */
function CountryChip({
	countries,
	country,
	onCountryChange,
}: Pick<PhoneFieldProps, "countries" | "country" | "onCountryChange">) {
	const current = countries.find((option) => option.code === country);
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLSelectElement>) => {
			onCountryChange(event.target.value);
		},
		[onCountryChange],
	);
	return (
		<span className={CHIP}>
			<span aria-hidden="true">
				{current === undefined ? "+" : `${current.code} ${current.dial}`}
			</span>
			<Icon name="chevron-down" size={14} strokeWidth={2.6} />
			<select
				aria-label={m.shared_phone_field_country_label()}
				value={country}
				onChange={handleChange}
				className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
			>
				{countries.map((option) => (
					<option key={option.code} value={option.code}>
						{`${option.name} (${option.dial})`}
					</option>
				))}
			</select>
		</span>
	);
}

/** The number itself, typed as a national number. */
function NumberInput({
	id,
	value,
	onChange,
	onBlur,
	placeholder,
	invalid,
	messageId,
}: Pick<PhoneFieldProps, "id" | "value" | "onChange"> & {
	readonly onBlur: (() => void) | undefined;
	readonly placeholder: string;
	readonly invalid: boolean;
	readonly messageId: string | undefined;
}) {
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			onChange(event.target.value);
		},
		[onChange],
	);
	return (
		<input
			id={id}
			type="tel"
			inputMode="tel"
			autoComplete="tel-national"
			value={value}
			placeholder={placeholder}
			onChange={handleChange}
			onBlur={onBlur}
			aria-invalid={invalid ? true : undefined}
			aria-describedby={messageId}
			className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-lg text-ink placeholder:text-ink-subtle focus-visible:outline-none"
		/>
	);
}

/**
 * A phone number input with a country chip in front. The chip is a native `<select>` laid over
 * it, the most usable list on phones and with screen readers; the chip's text is decoration.
 * One message shows: error, success or hint.
 */
export function PhoneField({
	id,
	label,
	value,
	onChange,
	onBlur,
	countries,
	country,
	onCountryChange,
	placeholder = "600 112 233",
	hint,
	success,
	error,
	className,
}: PhoneFieldProps) {
	const shown = pickMessage(error, success, hint);
	const messageId = `${id}-message`;
	const invalid = shown?.tone === "error";
	return (
		<div className={["flex flex-col gap-space-3", className].filter(Boolean).join(" ")}>
			<label htmlFor={id} className="text-label">
				{label}
			</label>
			<div className={`${BOX} ${invalid ? "border-danger" : "border-ink"}`}>
				<CountryChip
					countries={countries}
					country={country}
					onCountryChange={onCountryChange}
				/>
				<NumberInput
					id={id}
					value={value}
					onChange={onChange}
					onBlur={onBlur}
					placeholder={placeholder}
					invalid={invalid}
					messageId={shown === undefined ? undefined : messageId}
				/>
			</div>
			{shown !== undefined && <FieldMessage id={messageId} message={shown} />}
		</div>
	);
}
