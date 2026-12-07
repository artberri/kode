"use client";

import {
	type KeyboardEvent,
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";

import { m } from "../i18n/paraglide/messages";
import { Icon, type IconName } from "./icon";

const ITEM =
	"flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-pill border-0 bg-transparent px-3.5 " +
	"font-body text-body font-bold text-ink no-underline hover:bg-surface hover:text-ink " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

const TRIGGER =
	"flex cursor-pointer items-center gap-2.5 rounded-pill border-0 bg-transparent p-0 font-body text-ink " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet " +
	"lg:min-h-14 lg:w-full lg:border-firm lg:border-ink lg:bg-surface-raised lg:py-2 lg:pr-3.5 lg:pl-2";

const PANEL =
	"fixed inset-x-0 bottom-0 z-40 flex flex-col gap-1 rounded-t-[28px] border-t-firm border-ink " +
	"bg-surface-raised px-3 pt-4 pb-6 " +
	"lg:absolute lg:inset-x-0 lg:bottom-[calc(100%+10px)] lg:rounded-[24px] lg:border-firm lg:p-4";

/**
 * Calls `close` on a click outside `root`, or on `backdrop`, while `open`. The backdrop sits
 * inside `root` but covers the page, so a tap on it is a tap outside the menu. A click, not a
 * pointer down: the backdrop must still be there to take the tap's click, or the click falls
 * through to the control under it once the menu has closed.
 */
function useCloseOnClickOutside(
	root: RefObject<HTMLElement | null>,
	backdrop: RefObject<HTMLElement | null>,
	open: boolean,
	close: () => void,
): void {
	useEffect(() => {
		const closeOutside = (event: MouseEvent) => {
			if (
				open &&
				event.target instanceof Node &&
				(event.target === backdrop.current || root.current?.contains(event.target) !== true)
			) {
				close();
			}
		};
		document.addEventListener("click", closeOutside);
		return () => {
			document.removeEventListener("click", closeOutside);
		};
	}, [root, backdrop, open, close]);
}

function Avatar({ email }: { readonly email: string }) {
	return (
		<span
			aria-hidden="true"
			className="inline-flex size-11 flex-none items-center justify-center rounded-pill border-firm border-ink bg-lilac font-display text-[15px] font-extrabold lg:size-9 lg:text-[14px]"
		>
			{email.slice(0, 1).toUpperCase()}
		</span>
	);
}

/** Whether the menu is open, and the handlers that open and close it. */
function useMenuState(
	root: RefObject<HTMLElement | null>,
	backdrop: RefObject<HTMLElement | null>,
) {
	const [open, setOpen] = useState(false);
	const button = useRef<HTMLButtonElement>(null);
	const close = useCallback(() => {
		setOpen(false);
	}, []);
	const toggle = useCallback(() => {
		setOpen((wasOpen) => !wasOpen);
	}, []);
	const closeOnEscape = useCallback(
		(event: KeyboardEvent) => {
			if (open && event.key === "Escape") {
				setOpen(false);
				button.current?.focus();
			}
		},
		[open],
	);
	useCloseOnClickOutside(root, backdrop, open, close);
	return { open, button, toggle, closeOnEscape };
}

export interface AccountMenuProps {
	/** The signed-in account's email, on the button and at the top of the menu. */
	readonly email: string;
	/** The menu's items: `AccountMenuLink`s, and a form with an `AccountMenuButton` to sign out. */
	readonly children: ReactNode;
	readonly className?: string;
}

/**
 * The signed-in account's menu: a button with an avatar (and the email from `lg` up) that opens a
 * panel with the email and the account's actions, after the button so the Tab key goes on into it.
 * Above the button in the sidebar from `lg` up, and a sheet from the bottom of the screen below it.
 * Escape or a click outside closes it.
 */
export function AccountMenu({ email, children, className }: AccountMenuProps) {
	const panelId = useId();
	const root = useRef<HTMLDivElement>(null);
	const backdrop = useRef<HTMLDivElement>(null);
	const { open, button, toggle, closeOnEscape } = useMenuState(root, backdrop);

	return (
		// The keydown only listens for Escape bubbling up from the button or the menu's items.
		// eslint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control itself
		<div
			ref={root}
			onKeyDown={closeOnEscape}
			className={["relative", className].filter(Boolean).join(" ")}
		>
			{open && (
				<div
					ref={backdrop}
					aria-hidden="true"
					data-testid="account-menu-backdrop"
					className="fixed inset-0 z-30 bg-ink/35 lg:hidden"
				/>
			)}
			<button
				ref={button}
				type="button"
				aria-expanded={open}
				aria-controls={panelId}
				onClick={toggle}
				className={TRIGGER}
			>
				<Avatar email={email} />
				<span className="sr-only">{m.shared_account_menu_label()} </span>
				<span className="sr-only min-w-0 flex-1 text-left text-[14px] font-bold lg:not-sr-only">
					<span className="block truncate">{email}</span>
				</span>
				<Icon name="chevron-down" size={20} className="hidden lg:block" />
			</button>
			<div id={panelId} hidden={!open} className={PANEL}>
				<p className="m-0 px-3.5 pt-1 text-[13px] font-semibold text-ink-subtle">
					{m.shared_account_menu_signed_in_as()}
				</p>
				<p className="m-0 mb-2 border-b-2 border-line px-3.5 pb-3 text-[15px] font-bold [overflow-wrap:anywhere]">
					{email}
				</p>
				{children}
			</div>
		</div>
	);
}

export interface AccountMenuLinkProps {
	readonly href: string;
	readonly icon: IconName;
	readonly children: ReactNode;
}

/** A link in the account menu. */
export function AccountMenuLink({ href, icon, children }: AccountMenuLinkProps) {
	return (
		<a href={href} className={ITEM}>
			<Icon name={icon} />
			{children}
		</a>
	);
}

export interface AccountMenuButtonProps {
	readonly type: "button" | "submit";
	readonly icon: IconName;
	readonly children: ReactNode;
}

/** A button in the account menu, such as the submit button of the sign-out form. */
export function AccountMenuButton({ type, icon, children }: AccountMenuButtonProps) {
	return (
		<button type={type} className={ITEM}>
			<Icon name={icon} />
			{children}
		</button>
	);
}
