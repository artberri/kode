import { m } from "@/shared/i18n/paraglide/messages";
import { CopyButton } from "@/shared/ui/copy-button";
import { Icon } from "@/shared/ui/icon";

import type { ShortLinkView } from "../../application/short-link-view";
import { SHORT_LINK_PREFIX, shortLinkUrl } from "../web/paths";
import { linkName } from "./link-name";
import { LinkStatusPill } from "./link-status-switch";
import type { LinkThumbnail } from "./link-thumbnail";

export interface ShortLinkHeaderProps {
	readonly link: Pick<ShortLinkView, "code" | "destination" | "title">;
	/** Draws the link's QR thumbnail. */
	readonly thumbnail: LinkThumbnail;
}

const OPEN_LINK =
	"inline-flex min-h-11 flex-none items-center justify-center gap-2 rounded-pill border-firm " +
	"border-ink bg-surface-raised px-[18px] text-[15px] font-bold text-ink no-underline " +
	"hover:-translate-y-px motion-reduce:transform-none " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

/**
 * The top of a link's pages: its name, its short address as the page's heading, where it leads,
 * its status, then Kopiatu and Ireki in a new tab, and the QR thumbnail that opens its QR tab. A
 * `LinkStatusProvider` gives the status.
 */
export function ShortLinkHeader({ link, thumbnail }: ShortLinkHeaderProps) {
	return (
		<header className="flex min-w-0 flex-col gap-5 rounded-[28px] border-firm border-ink bg-surface-raised p-5 sm:flex-row sm:items-center sm:px-8 sm:py-7">
			<div className="flex min-w-0 flex-1 flex-col gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
					<p className="m-0 min-w-0 font-display text-[12px] font-bold tracking-[0.08em] text-violet uppercase">
						{m.dashboard_link_eyebrow({ name: linkName(link) })}
					</p>
					<LinkStatusPill />
				</div>
				<h1 className="m-0 font-display text-[length:clamp(26px,4vw,40px)] leading-[1.2] font-extrabold tracking-[-0.03em] wrap-anywhere">
					{SHORT_LINK_PREFIX}
					<span className="text-violet">{link.code}</span>
				</h1>
				<p className="m-0 flex min-w-0 items-center gap-1.5 text-[14px] text-ink-muted sm:text-[16px]">
					<Icon name="arrow-right" size={16} />
					<span className="sr-only">{m.dashboard_links_destination_prefix()} </span>
					<span title={link.destination} className="min-w-0 truncate">
						{link.destination}
					</span>
				</p>
				<div className="mt-1.5 flex flex-wrap items-center gap-3">
					<CopyButton text={shortLinkUrl(link.code)} />
					<a
						href={shortLinkUrl(link.code)}
						target="_blank"
						rel="noopener noreferrer"
						className={OPEN_LINK}
					>
						<Icon name="external-link" size={18} />
						{m.dashboard_links_menu_open()}
						<span className="sr-only"> {m.shared_open_page_new_tab()}</span>
					</a>
				</div>
			</div>
			{thumbnail({ code: link.code, name: linkName(link), size: 96 })}
		</header>
	);
}
