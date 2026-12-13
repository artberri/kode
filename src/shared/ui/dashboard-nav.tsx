"use client";

import { useMemo, useRef } from "react";

import { Icon, type IconName } from "./icon";
import { useDismissableDetails } from "./use-dismissable-details";

export interface DashboardNavItem {
	readonly href: string;
	readonly label: string;
	readonly icon: IconName;
	/** The section the page belongs to: marked with `aria-current="page"`. */
	readonly current: boolean;
	/**
	 * Puts the section in the "Gehiago" list on phones, where the bar has room for five buttons,
	 * with this line under its name. The sidebar lists it in its place.
	 */
	readonly more?: string | undefined;
}

export interface DashboardNavProps {
	/** Accessible name of the navigation. */
	readonly label: string;
	readonly items: readonly DashboardNavItem[];
	/** The phone bar's fifth button, when some section has `more`: "Gehiago". */
	readonly moreLabel?: string;
	/** The heading of the fifth button's list: "Tresnak". */
	readonly moreHeading?: string;
	readonly className?: string;
}

const LINK =
	"flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-pill border-2 border-transparent " +
	"px-1 text-center text-[12px] leading-tight font-bold text-ink no-underline " +
	"hover:border-line-strong hover:text-ink " +
	"aria-[current=page]:border-ink aria-[current=page]:bg-butter " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet " +
	"lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:border-firm lg:px-4 lg:text-left lg:text-body";

const MORE_BUTTON =
	"flex min-h-14 cursor-pointer list-none flex-col items-center justify-center gap-0.5 rounded-pill " +
	"border-2 border-transparent px-1 text-center text-[12px] leading-tight font-bold text-ink " +
	"hover:border-line-strong [&::-webkit-details-marker]:hidden " +
	"group-open:border-ink group-open:bg-butter data-current:border-ink data-current:bg-butter " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

const MORE_LINK =
	"flex min-h-14 items-center gap-3 rounded-pill border-2 border-transparent px-3.5 py-1.5 font-bold " +
	"text-ink no-underline hover:bg-surface hover:text-ink " +
	"aria-[current=page]:border-ink aria-[current=page]:bg-butter " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

/** The bar's fifth button on phones, opening a list of the sections that don't fit the bar. */
function MoreMenu({
	label,
	heading,
	items,
}: {
	readonly label: string;
	readonly heading: string;
	readonly items: readonly DashboardNavItem[];
}) {
	const ref = useRef<HTMLDetailsElement>(null);
	useDismissableDetails(ref);
	const current = items.some((item) => item.current);
	return (
		<details ref={ref} className="group lg:hidden">
			<summary data-current={current ? "" : undefined} className={MORE_BUTTON}>
				<Icon name="dots" />
				{label}
			</summary>
			{/* A scrim over the page while the list is open; a press on it closes the list. */}
			<div aria-hidden="true" data-dismiss="" className="fixed inset-0 -z-10 bg-ink/35" />
			<div className="absolute inset-x-0 bottom-full mb-3 flex flex-col gap-1 rounded-[24px] border-firm border-ink bg-surface-raised p-3.5">
				<h2 className="m-0 px-3.5 pt-1 pb-2 font-display text-[12px] font-bold tracking-[0.08em] text-violet uppercase">
					{heading}
				</h2>
				<ul className="m-0 flex list-none flex-col gap-1 p-0">
					{items.map((item) => (
						<li key={item.href}>
							<a
								href={item.href}
								aria-current={item.current ? "page" : undefined}
								className={MORE_LINK}
							>
								<Icon name={item.icon} />
								<span className="flex flex-col">
									<span>{item.label}</span>
									<small className="text-[13px] font-medium text-ink-muted">
										{item.more}
									</small>
								</span>
							</a>
						</li>
					))}
				</ul>
			</div>
		</details>
	);
}

/**
 * The dashboard's sections: a vertical list in the sidebar from `lg` up, and a tab bar fixed to the
 * bottom of the screen below it, with at most five buttons: the sections marked `more` go in a
 * list behind the fifth, "Gehiago". Plain links, so the Tab key reaches each in order.
 */
export function DashboardNav({
	label,
	items,
	moreLabel,
	moreHeading,
	className,
}: DashboardNavProps) {
	const inMore = useMemo(() => items.filter((item) => item.more !== undefined), [items]);
	return (
		<nav
			aria-label={label}
			className={["fixed inset-x-3 bottom-4 z-20 lg:static", className]
				.filter(Boolean)
				.join(" ")}
		>
			<ul
				className={
					"m-0 grid list-none auto-cols-fr grid-flow-col gap-1 rounded-pill border-firm border-ink bg-surface-raised p-1.5 " +
					"lg:flex lg:flex-col lg:gap-1.5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
				}
			>
				{items.map((item) => (
					<li
						key={item.href}
						className={item.more === undefined ? undefined : "max-lg:hidden"}
					>
						<a
							href={item.href}
							aria-current={item.current ? "page" : undefined}
							className={LINK}
						>
							<Icon name={item.icon} />
							{item.label}
						</a>
					</li>
				))}
				{moreLabel !== undefined && inMore.length > 0 && (
					<li className="lg:hidden">
						<MoreMenu
							label={moreLabel}
							heading={moreHeading ?? moreLabel}
							items={inMore}
						/>
					</li>
				)}
			</ul>
		</nav>
	);
}
