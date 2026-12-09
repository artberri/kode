import type { MouseEvent, MouseEventHandler, ReactNode } from "react";

import { Icon, type IconName } from "./icon";

export type ButtonVariant = "primary" | "secondary" | "outline" | "danger";
export type ButtonSize = "md" | "lg";

interface CommonProps {
	/**
	 * `primary` lilac, at most one per view; `secondary` ink; `outline` white; `danger` white with a
	 * danger border and text, for what can't be undone. Default `primary`.
	 */
	readonly variant?: ButtonVariant;
	/** `md` 46px tall (default), `lg` 56px. */
	readonly size?: ButtonSize;
	/** A leading icon, only when it adds meaning. */
	readonly icon?: IconName;
	/** Fills its container's width. */
	readonly block?: boolean;
	/** An imperative verb in Basque, sentence case: "Deskargatu PNG". */
	readonly children: ReactNode;
	readonly className?: string;
}

interface ActionProps extends CommonProps {
	readonly href?: undefined;
	readonly type?: "button" | "submit";
	/** Dashed and grey; say why next to it. */
	readonly disabled?: boolean;
	/**
	 * Working on it, as while its form sends: it keeps its look, shows a spinner in place of its
	 * icon, and ignores clicks. It stays focusable, so the keyboard doesn't lose its place.
	 */
	readonly pending?: boolean;
	readonly onClick?: MouseEventHandler<HTMLButtonElement>;
}

interface LinkProps extends CommonProps {
	/** Renders a link styled as a button, for navigation. */
	readonly href: string;
}

export type ButtonProps = ActionProps | LinkProps;

const BASE =
	"inline-flex items-center justify-center gap-2.5 rounded-pill border-firm font-body font-bold " +
	"no-underline cursor-pointer transition-transform duration-[120ms] " +
	"not-disabled:not-data-pending:hover:-translate-y-px " +
	"not-disabled:not-data-pending:active:translate-y-px data-pending:cursor-progress " +
	"motion-reduce:transition-none motion-reduce:transform-none " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet " +
	"disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-strong " +
	"disabled:bg-surface disabled:text-ink-subtle";

const VARIANTS: Record<ButtonVariant, string> = {
	primary: "border-ink bg-lilac text-ink",
	secondary: "border-ink bg-ink text-on-ink",
	outline: "border-ink bg-surface-raised text-ink",
	danger: "border-danger bg-surface-raised text-danger not-disabled:hover:bg-danger-soft",
};

const SIZES: Record<
	ButtonSize,
	{ readonly box: string; readonly icon: number; readonly spinner: string }
> = {
	md: { box: "min-h-[46px] px-[22px] text-[15px]", icon: 18, spinner: "size-[18px]" },
	lg: { box: "min-h-14 px-7 text-button", icon: 22, spinner: "size-[22px]" },
};

// A ring with a gap, in the text's colour. Reduced motion slows it down rather than stopping it,
// since a still ring would say nothing.
const SPINNER =
	"inline-block flex-none animate-spin rounded-full border-2 border-current border-r-transparent " +
	"motion-reduce:animate-[spin_2s_linear_infinite]";

/** Stops a pending button's click, and with it the form's submit. */
function ignoreClick(event: MouseEvent<HTMLButtonElement>) {
	event.preventDefault();
}

/** A pill button with a firm ink border; with `href`, a link that looks like one. */
export function Button(props: ButtonProps) {
	const { variant = "primary", size = "md", icon, block = false, children, className } = props;
	const classes = [BASE, VARIANTS[variant], SIZES[size].box, block && "w-full", className]
		.filter(Boolean)
		.join(" ");
	if (props.href !== undefined) {
		return (
			<a href={props.href} className={classes}>
				{icon !== undefined && <Icon name={icon} size={SIZES[size].icon} />}
				<span>{children}</span>
			</a>
		);
	}
	const pending = props.pending === true;
	let lead: ReactNode = null;
	if (pending) {
		lead = <span aria-hidden="true" className={`${SPINNER} ${SIZES[size].spinner}`} />;
	} else if (icon !== undefined) {
		lead = <Icon name={icon} size={SIZES[size].icon} />;
	}
	return (
		<button
			type={props.type ?? "button"}
			disabled={props.disabled}
			aria-disabled={pending ? true : undefined}
			data-pending={pending ? "" : undefined}
			onClick={pending ? ignoreClick : props.onClick}
			className={classes}
		>
			{lead}
			<span>{children}</span>
		</button>
	);
}
