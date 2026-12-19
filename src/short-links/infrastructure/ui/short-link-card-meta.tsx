import { basqueDate } from "@/shared/i18n/dates";
import { m } from "@/shared/i18n/paraglide/messages";

import type { ShortLinkView } from "../../application/short-link-view";
import { SoonTag } from "./soon-tag";
import { StatusPill } from "./status-pill";

/** A card's last line: the link's status, its date and its clicks, "laster" until the stats (E5). */
export function ShortLinkCardMeta({
	link,
}: {
	readonly link: Pick<ShortLinkView, "status" | "createdAt">;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2.5 text-[13px] text-ink-subtle">
			<StatusPill active={link.status === "active"} />
			<time dateTime={link.createdAt.toISOString()}>{basqueDate(link.createdAt)}</time>
			<span aria-hidden="true">·</span>
			<span className="inline-flex items-center gap-1.5">
				{m.dashboard_links_clicks()} <SoonTag />
			</span>
		</div>
	);
}
