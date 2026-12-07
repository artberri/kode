import { Icon, type IconName } from "./icon";

export interface DashboardNavItem {
	readonly href: string;
	readonly label: string;
	readonly icon: IconName;
	/** The section the page belongs to: marked with `aria-current="page"`. */
	readonly current: boolean;
}

export interface DashboardNavProps {
	/** Accessible name of the navigation. */
	readonly label: string;
	readonly items: readonly DashboardNavItem[];
	readonly className?: string;
}

const LINK =
	"flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-pill border-2 border-transparent " +
	"px-1 text-center text-[12px] leading-tight font-bold text-ink no-underline " +
	"hover:border-line-strong hover:text-ink " +
	"aria-[current=page]:border-ink aria-[current=page]:bg-butter " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet " +
	"lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:border-firm lg:px-4 lg:text-left lg:text-body";

/**
 * The dashboard's sections: a vertical list in the sidebar from `lg` up, and a tab bar fixed to the
 * bottom of the screen below it. Plain links, so the Tab key reaches each in order.
 */
export function DashboardNav({ label, items, className }: DashboardNavProps) {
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
					<li key={item.href}>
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
			</ul>
		</nav>
	);
}
