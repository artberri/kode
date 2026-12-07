import { m } from "../i18n/paraglide/messages";
import { Icon } from "./icon";
import { PageAvatar } from "./page-avatar";

export interface OpenPageLinkProps {
	/** The bio page's name, its address on `kode.eus`. */
	readonly name: string;
	/** The page's public address. */
	readonly href: string;
}

/** The current bio page, to open as visitors see it, in a new tab. Always at the sidebar's foot. */
export function OpenPageLink({ name, href }: OpenPageLinkProps) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noreferrer"
			className={
				"flex items-center gap-2.5 rounded-[20px] border-firm border-ink bg-surface-raised py-2.5 pr-3 pl-2 " +
				"text-ink no-underline hover:text-ink " +
				"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet"
			}
		>
			<PageAvatar name={name} />
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-[13px] text-ink-subtle">{m.shared_open_page_label()}</span>
				<span className="truncate text-[15px] font-bold">kode.eus/{name}</span>
			</span>
			<span className="sr-only">{m.shared_open_page_new_tab()}</span>
			<Icon name="external-link" size={20} />
		</a>
	);
}
