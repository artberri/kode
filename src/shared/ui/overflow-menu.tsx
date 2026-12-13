"use client";

import { type ReactNode, useRef } from "react";

import { m } from "@/shared/i18n/paraglide/messages";

import { Icon, type IconName } from "./icon";
import { useDismissableDetails } from "./use-dismissable-details";

export interface OverflowMenuProps {
	/** The button's accessible name, naming what the menu acts on: "Aukera gehiago: <title>". */
	readonly label: string;
	/** `OverflowMenuLink`s, and forms holding an `OverflowMenuButton`, in order. */
	readonly children: ReactNode;
	readonly className?: string;
}

const BUTTON =
	"flex size-11 flex-none cursor-pointer list-none items-center justify-center rounded-full " +
	"border-firm border-ink bg-surface-raised text-ink hover:bg-surface group-open:bg-surface " +
	"[&::-webkit-details-marker]:hidden " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

const ITEM =
	"flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-pill border-0 bg-transparent px-3.5 " +
	"text-left font-body text-[15px] font-bold text-ink no-underline hover:bg-surface hover:text-ink " +
	"focus-visible:outline-focus focus-visible:outline-offset-0 focus-visible:outline-violet";

/**
 * A round "…" button that opens a short list of actions on one thing, such as a link's card. A
 * native `<details>`, so it opens and closes from the keyboard and without JavaScript; with it,
 * Escape closes it and returns focus to its button, and a press outside closes it.
 */
export function OverflowMenu({ label, children, className }: OverflowMenuProps) {
	const ref = useRef<HTMLDetailsElement>(null);
	useDismissableDetails(ref);
	return (
		<details ref={ref} className={["group relative", className].filter(Boolean).join(" ")}>
			<summary aria-label={label} className={BUTTON}>
				<Icon name="dots" size={20} />
			</summary>
			<div className="absolute top-[calc(100%+8px)] right-0 z-10 flex w-60 flex-col gap-1 rounded-[24px] border-firm border-ink bg-surface-raised p-2.5">
				{children}
			</div>
		</details>
	);
}

interface ItemProps {
	readonly icon: IconName;
	/** A verb: "Ireki", "Eten". */
	readonly children: string;
}

/** A menu item that goes somewhere; `newTab` opens it in a new tab and says so to screen readers. */
export function OverflowMenuLink({
	href,
	icon,
	newTab = false,
	children,
}: ItemProps & { readonly href: string; readonly newTab?: boolean }) {
	return (
		<a
			href={href}
			className={ITEM}
			{...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
		>
			<Icon name={icon} size={20} />
			{children}
			{newTab && <span className="sr-only"> {m.shared_open_page_new_tab()}</span>}
		</a>
	);
}

/** A menu item that posts the form around it at once. */
export function OverflowMenuButton({ icon, children }: ItemProps) {
	return (
		<button type="submit" className={ITEM}>
			<Icon name={icon} size={20} />
			{children}
		</button>
	);
}
