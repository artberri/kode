import { m } from "@/shared/i18n/paraglide/messages";
import { CopyButton } from "@/shared/ui/copy-button";
import { Icon } from "@/shared/ui/icon";

import type { ShortLinkView } from "../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../web/link-list-handlers";
import { linkPagePath, SHORT_LINK_PREFIX, shortLinkUrl } from "../web/paths";
import { linkName } from "./link-name";
import type { LinkThumbnail } from "./link-thumbnail";
import { ShortLinkCardMeta } from "./short-link-card-meta";
import { ShortLinkMenu } from "./short-link-menu";

export interface ShortLinkCardProps {
	readonly link: Pick<ShortLinkView, "code" | "destination" | "title" | "status" | "createdAt">;
	/** The Server Actions the menu's Eten and Aktibatu post to. */
	readonly pause: FormAction<StatusChangeAnswer<"paused">>;
	readonly resume: FormAction<StatusChangeAnswer<"resumed">>;
	/** Draws the link's QR thumbnail. */
	readonly thumbnail: LinkThumbnail;
}

/**
 * One short link in the dashboard's list: its name, its short address, where it leads, its status
 * and date, its clicks "laster", its QR thumbnail, then Kopiatu and a "…" menu that opens it, edits it, pauses or resumes it at once, and
 * deletes it. Its name opens its page.
 */
export function ShortLinkCard({ link, pause, resume, thumbnail }: ShortLinkCardProps) {
	const name = linkName(link);
	const address = `${SHORT_LINK_PREFIX}${link.code}`;
	return (
		<article className="grid grid-cols-1 gap-3 rounded-[28px] border-firm border-ink bg-surface-raised p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:px-[22px] sm:py-5">
			<div className="flex min-w-0 items-center gap-4">
				{thumbnail({ code: link.code, name, size: 76 })}
				<div className="flex min-w-0 flex-col gap-1.5">
					<h3 className="m-0 truncate text-[16px] font-bold sm:text-[18px]">
						<a
							href={linkPagePath(link.code)}
							className="text-ink no-underline hover:text-violet hover:underline focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet"
						>
							{name}
						</a>
					</h3>
					<span className="font-display text-[14px] font-bold tracking-[-0.01em] text-violet sm:text-[16px]">
						{address}
					</span>
					<p className="m-0 flex min-w-0 items-center gap-1.5 text-[13px] text-ink-muted sm:text-small">
						<Icon name="arrow-right" size={14} />
						<span className="sr-only">{m.dashboard_links_destination_prefix()} </span>
						<span title={link.destination} className="min-w-0 truncate">
							{link.destination}
						</span>
					</p>
					<ShortLinkCardMeta link={link} />
				</div>
			</div>
			<div className="flex items-center gap-2.5">
				<CopyButton
					text={shortLinkUrl(link.code)}
					name={m.dashboard_links_copy_name({ address })}
				/>
				<ShortLinkMenu link={link} name={name} pause={pause} resume={resume} />
			</div>
		</article>
	);
}
