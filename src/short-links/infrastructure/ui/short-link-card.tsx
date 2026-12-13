import { basqueDate } from "@/shared/i18n/dates";
import { m } from "@/shared/i18n/paraglide/messages";
import { CopyButton } from "@/shared/ui/copy-button";
import { Icon } from "@/shared/ui/icon";
import { OverflowMenu, OverflowMenuLink } from "@/shared/ui/overflow-menu";

import type { ShortLinkView } from "../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../web/link-list-handlers";
import { SHORT_LINK_PREFIX, shortLinkUrl } from "../web/paths";
import { LinkStatusForm } from "./link-status-form";

export interface ShortLinkCardProps {
	readonly link: Pick<ShortLinkView, "code" | "destination" | "title" | "status" | "createdAt">;
	/** The Server Actions the menu's Eten and Aktibatu post to. */
	readonly pause: FormAction<StatusChangeAnswer<"paused">>;
	readonly resume: FormAction<StatusChangeAnswer<"resumed">>;
}

/** What names a link: its title, or its destination's host when it has none. */
function nameOf({ title, destination }: ShortLinkCardProps["link"]): string {
	return title ?? new URL(destination).hostname;
}

/** Aktibo on mint, or Etenda dashed. */
function StatusPill({ status }: Pick<ShortLinkCardProps["link"], "status">) {
	const active = status === "active";
	return (
		<span
			className={`inline-flex items-center gap-1.5 rounded-pill border-[1.5px] border-ink px-2.5 py-0.5 text-[12px] font-bold text-ink ${active ? "bg-mint" : "border-dashed bg-surface-raised"}`}
		>
			<i aria-hidden="true" className="size-[7px] rounded-full bg-ink" />
			{active ? m.dashboard_links_status_active() : m.dashboard_links_status_paused()}
		</span>
	);
}

/**
 * One short link in the dashboard's list: its name, its short address, where it leads, its status
 * and date, then Kopiatu and a "…" menu that opens it, and pauses or resumes it at once.
 */
export function ShortLinkCard({ link, pause, resume }: ShortLinkCardProps) {
	const name = nameOf(link);
	const address = `${SHORT_LINK_PREFIX}${link.code}`;
	return (
		<article className="grid grid-cols-1 gap-3 rounded-[28px] border-firm border-ink bg-surface-raised p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:px-[22px] sm:py-5">
			<div className="flex min-w-0 flex-col gap-1.5">
				<h3 className="m-0 truncate text-[16px] font-bold sm:text-[18px]">{name}</h3>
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
				<div className="flex flex-wrap items-center gap-2.5 text-[13px] text-ink-subtle">
					<StatusPill status={link.status} />
					<time dateTime={link.createdAt.toISOString()}>
						{basqueDate(link.createdAt)}
					</time>
				</div>
			</div>
			<div className="flex items-center gap-2.5">
				<CopyButton
					text={shortLinkUrl(link.code)}
					name={m.dashboard_links_copy_name({ address })}
				/>
				<OverflowMenu label={m.dashboard_links_menu_label({ title: name })}>
					<OverflowMenuLink href={shortLinkUrl(link.code)} icon="external-link" newTab>
						{m.dashboard_links_menu_open()}
					</OverflowMenuLink>
					{link.status === "active" ? (
						<LinkStatusForm action={pause} code={link.code} icon="pause">
							{m.dashboard_links_menu_pause()}
						</LinkStatusForm>
					) : (
						<LinkStatusForm action={resume} code={link.code} icon="play">
							{m.dashboard_links_menu_resume()}
						</LinkStatusForm>
					)}
				</OverflowMenu>
			</div>
		</article>
	);
}
