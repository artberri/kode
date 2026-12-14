import { Icon, type IconName } from "./icon";

export interface SectionTab {
	readonly href: string;
	readonly label: string;
	readonly icon?: IconName;
	/** The page being shown. */
	readonly current: boolean;
}

export interface SectionTabsProps {
	/** Names the navigation for screen readers: what the pages are the parts of. */
	readonly label: string;
	readonly items: readonly SectionTab[];
	readonly className?: string;
}

const TAB =
	"-mb-0.5 inline-flex min-h-12 flex-none items-center gap-2 border-b-[3px] border-transparent " +
	"px-[18px] text-[16px] font-bold text-ink-subtle no-underline hover:text-ink " +
	"aria-[current=page]:border-violet aria-[current=page]:text-ink " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

/**
 * Underline tabs that are links to the pages of one thing (a link's Laburdura, QR kodea and
 * Estatistikak), unlike `Tabs`, which switches panels on one page. The current page's tab has
 * `aria-current="page"` and the violet underline. Plain links, so they work without JavaScript.
 */
export function SectionTabs({ label, items, className }: SectionTabsProps) {
	return (
		<nav
			aria-label={label}
			className={["flex gap-2 overflow-x-auto border-b-2 border-line", className]
				.filter(Boolean)
				.join(" ")}
		>
			{items.map((item) => (
				<a
					key={item.href}
					href={item.href}
					aria-current={item.current ? "page" : undefined}
					className={TAB}
				>
					{item.icon !== undefined && <Icon name={item.icon} size={18} />}
					{item.label}
				</a>
			))}
		</nav>
	);
}
