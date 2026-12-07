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
import { Icon } from "./icon";
import { PageAvatar } from "./page-avatar";

const ROW =
	"flex w-full items-center gap-2.5 rounded-[18px] border-2 border-transparent py-2 pr-2.5 pl-2 " +
	"text-left font-body text-ink no-underline " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

const TRIGGER =
	"flex max-w-[210px] cursor-pointer items-center gap-2.5 rounded-pill border-firm border-ink " +
	"bg-surface-raised py-1 pr-2.5 pl-1 text-left font-body text-ink " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet " +
	"lg:w-full lg:max-w-none lg:rounded-[20px] lg:py-2 lg:pr-3 lg:pl-2";

const PANEL =
	"fixed inset-x-0 bottom-0 z-40 flex flex-col gap-1 rounded-t-[28px] border-t-firm border-ink " +
	"bg-surface-raised px-3 pt-4 pb-6 " +
	"lg:absolute lg:inset-x-0 lg:top-[calc(100%+8px)] lg:bottom-auto lg:rounded-[24px] lg:border-firm lg:p-3";

export interface PageSwitcherPage {
	/** The page's name, its address on `kode.eus`. */
	readonly name: string;
	/** Where choosing it goes. */
	readonly href: string;
	/** The page the dashboard is showing. */
	readonly current: boolean;
}

/**
 * Calls `close` on a click outside `root`, or on `backdrop`, while `open`. The backdrop sits
 * inside `root` but covers the page, so a tap on it is a tap outside the switcher. A click, not a
 * pointer down: the backdrop must still be there to take the tap's click, or the click falls
 * through to the control under it once the switcher has closed.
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

/** Whether the switcher is open, and the handlers that open and close it. */
function useSwitcherState(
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

function Trigger({
	current,
	count,
	limit,
}: {
	readonly current: PageSwitcherPage | undefined;
	readonly count: number;
	readonly limit: number;
}) {
	return (
		<>
			{current === undefined ? <PageAvatar /> : <PageAvatar name={current.name} />}
			<span className="sr-only">{m.shared_page_switcher_label()} </span>
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="truncate text-[14px] font-bold lg:text-[15px]">
					{current?.name ?? m.shared_page_switcher_heading()}
				</span>
				<span className="hidden truncate text-[13px] text-ink-subtle lg:block">
					{current === undefined
						? m.shared_page_switcher_count({ count, limit })
						: `kode.eus/${current.name}`}
				</span>
			</span>
			<Icon name="selector" size={18} />
		</>
	);
}

function NewPage({
	href,
	count,
	limit,
}: {
	readonly href: string | undefined;
	readonly count: number;
	readonly limit: number;
}) {
	const content = (
		<>
			<PageAvatar />
			<span className="flex min-w-0 flex-col">
				<span className="text-[15px] font-bold">{m.shared_page_switcher_new()}</span>
				<span className="text-[13px] text-ink-subtle">
					{m.shared_page_switcher_count({ count, limit })}
				</span>
			</span>
		</>
	);
	return href === undefined || count >= limit ? (
		<button type="button" disabled className={`${ROW} bg-transparent opacity-60`}>
			{content}
		</button>
	) : (
		<a href={href} className={`${ROW} hover:bg-surface hover:text-ink`}>
			{content}
		</a>
	);
}

function PanelItems({ pages, limit, newPageHref, children }: Omit<PageSwitcherProps, "className">) {
	return (
		<>
			{pages.map((page) => (
				<a
					key={page.name}
					href={page.href}
					aria-current={page.current ? "true" : undefined}
					className={`${ROW} hover:border-line-strong hover:text-ink aria-[current=true]:border-ink aria-[current=true]:bg-butter`}
				>
					<PageAvatar name={page.name} />
					<span className="flex min-w-0 flex-col">
						<span className="truncate text-[15px] font-bold">{page.name}</span>
						<span className="truncate text-[13px] text-ink-subtle">
							kode.eus/{page.name}
						</span>
					</span>
				</a>
			))}
			{pages.length > 0 && <hr className="mx-1 my-1.5 border-0 border-t-2 border-line" />}
			<NewPage href={newPageHref} count={pages.length} limit={limit} />
			{children !== undefined && (
				<div className="flex flex-col gap-1 lg:hidden">
					<hr className="mx-1 my-1.5 border-0 border-t-2 border-line" />
					{children}
				</div>
			)}
		</>
	);
}

export interface PageSwitcherProps {
	/** The account's bio pages, at most `limit`. */
	readonly pages: readonly PageSwitcherPage[];
	/** How many bio pages an account may have. */
	readonly limit: number;
	/** Where "Orri berria" goes; without it, or at the limit, the item is disabled. */
	readonly newPageHref?: string | undefined;
	/** Shown under the pages below `lg` only, where the sidebar's footer isn't: sign-out. */
	readonly children?: ReactNode;
	readonly className?: string;
}

/**
 * The account's bio pages: a button with the current page that opens the list of pages and "Orri
 * berria", after the button so the Tab key goes on into it. Below it in the sidebar from `lg` up,
 * and a sheet from the bottom of the screen below it, which also holds `children`. Escape or a
 * click outside closes it.
 */
export function PageSwitcher({
	pages,
	limit,
	newPageHref,
	children,
	className,
}: PageSwitcherProps) {
	const panelId = useId();
	const root = useRef<HTMLDivElement>(null);
	const backdrop = useRef<HTMLDivElement>(null);
	const { open, button, toggle, closeOnEscape } = useSwitcherState(root, backdrop);
	const current = pages.find((page) => page.current);

	return (
		// eslint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the keydown only hears Escape bubbling up
		<div
			ref={root}
			onKeyDown={closeOnEscape}
			className={["relative", className].filter(Boolean).join(" ")}
		>
			{open && (
				<div
					ref={backdrop}
					aria-hidden="true"
					data-testid="page-switcher-backdrop"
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
				<Trigger current={current} count={pages.length} limit={limit} />
			</button>
			<div id={panelId} hidden={!open} className={PANEL}>
				<p className="m-0 px-2.5 pt-1 pb-1.5 text-[13px] font-bold text-ink-subtle lg:hidden">
					{m.shared_page_switcher_heading()}
				</p>
				<PanelItems pages={pages} limit={limit} newPageHref={newPageHref}>
					{children}
				</PanelItems>
			</div>
		</div>
	);
}
