import {
	type ChangeEvent,
	type Ref,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { Icon, type IconName } from "./icon";
import { RadioFieldset, type RadioGroupProps, useRadioChange } from "./radio-group";

export interface ChoiceChip<Value extends string> {
	readonly value: Value;
	readonly label: string;
	readonly icon?: IconName;
}

export interface ChoiceChipsProps<Value extends string> extends Omit<
	RadioGroupProps<Value>,
	"showLegend"
> {
	readonly items: readonly ChoiceChip<Value>[];
	readonly value: Value;
	/** Keeps the legend for screen readers only, when a heading right above already names the group. */
	readonly hideLegend?: boolean;
	/** A line under the chips that describes the group. */
	readonly hint?: string | undefined;
	/**
	 * Items kept behind a "more" button after `items`, shown once it is pressed, or while one of
	 * them is the value.
	 */
	readonly more?: {
		readonly label: string;
		readonly items: readonly ChoiceChip<Value>[];
	};
}

const CHIP =
	"inline-flex min-h-11 cursor-pointer items-center gap-space-2 rounded-pill border-soft " +
	"border-line-strong bg-surface text-[15px] font-semibold text-ink " +
	"has-checked:border-firm has-checked:border-ink has-checked:bg-butter has-checked:font-bold " +
	"has-focus-visible:outline-focus has-focus-visible:outline-offset-2 has-focus-visible:outline-violet";

/**
 * The "more" button: drawn as an unselected pill, with a chevron after its label, as a Disclosure
 * opens, so it reads as "show more choices" rather than as one of them.
 */
const MORE_BUTTON =
	"inline-flex min-h-11 cursor-pointer items-center gap-space-2 rounded-pill border-soft " +
	"border-line-strong bg-surface pr-3 pl-4 text-[15px] font-semibold text-ink " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

/** One pill: a visually hidden radio inside its label. */
function Chip<Value extends string>({
	name,
	item,
	checked,
	onChange,
	inputRef,
}: {
	readonly name: string;
	readonly item: ChoiceChip<Value>;
	readonly checked: boolean;
	readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
	readonly inputRef: Ref<HTMLInputElement> | undefined;
}) {
	return (
		<label className={`${CHIP} ${item.icon === undefined ? "px-4" : "pr-4 pl-3"}`}>
			<input
				type="radio"
				name={name}
				value={item.value}
				checked={checked}
				onChange={onChange}
				ref={inputRef}
				className="sr-only"
			/>
			{item.icon !== undefined && <Icon name={item.icon} size={20} />}
			{item.label}
		</label>
	);
}

/** The button that reveals the items behind `more`; it goes once they show. */
function MoreButton({ label, onClick }: { readonly label: string; readonly onClick: () => void }) {
	return (
		<button type="button" aria-expanded="false" onClick={onClick} className={MORE_BUTTON}>
			{label}
			<Icon name="chevron-down" size={20} />
		</button>
	);
}

/**
 * Whether the items behind `more` show, and the ref of the first of them, which takes focus once
 * the button reveals them.
 */
function useMore<Value extends string>(
	moreItems: readonly ChoiceChip<Value>[] | undefined,
	value: Value,
) {
	const [expanded, setExpanded] = useState(false);
	const firstMore = useRef<HTMLInputElement>(null);
	useEffect(() => {
		if (expanded) firstMore.current?.focus();
	}, [expanded]);
	const expand = useCallback(() => {
		setExpanded(true);
	}, []);
	const shown = expanded || (moreItems?.some((item) => item.value === value) ?? false);
	return { shown, expand, firstMore };
}

/**
 * A radio group drawn as pills, with an optional icon; the checked pill turns butter. The legend
 * shows as a field label. The radios are real, so arrow keys move the choice, and the pills wrap.
 * With `more`, the rest of the items wait behind a button, which hands focus to the first of them.
 */
export function ChoiceChips<Value extends string>({
	name,
	legend,
	hideLegend = false,
	items,
	value,
	onChange,
	hint,
	more,
	className,
}: ChoiceChipsProps<Value>) {
	const moreItems = more?.items;
	const allItems = useMemo(() => [...items, ...(moreItems ?? [])], [items, moreItems]);
	const handleChange = useRadioChange(allItems, onChange);
	const hintId = `${name}-hint`;
	const { shown: moreShown, expand, firstMore } = useMore(moreItems, value);
	return (
		<RadioFieldset
			legend={legend}
			showLegend={!hideLegend}
			legendClassName="mb-space-3 p-0 text-label"
			describedBy={hint === undefined ? undefined : hintId}
			className={className}
		>
			<div className="flex flex-wrap gap-space-2">
				{(moreShown ? allItems : items).map((item, index) => (
					<Chip
						key={item.value}
						name={name}
						item={item}
						checked={item.value === value}
						onChange={handleChange}
						inputRef={index === items.length ? firstMore : undefined}
					/>
				))}
				{more !== undefined && !moreShown && (
					<MoreButton label={more.label} onClick={expand} />
				)}
			</div>
			{hint !== undefined && (
				<p id={hintId} className="m-0 mt-space-3 text-small text-ink-muted">
					{hint}
				</p>
			)}
		</RadioFieldset>
	);
}
