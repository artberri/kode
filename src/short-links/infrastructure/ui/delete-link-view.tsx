import { m } from "@/shared/i18n/paraglide/messages";
import { Icon } from "@/shared/ui/icon";

import type { ShortLinkView } from "../../application/short-link-view";
import type { FormAction } from "../web/link-list-handlers";
import type { DeleteAnswer } from "../web/link-page-handlers";
import { linkPagePath, SHORT_LINK_PREFIX } from "../web/paths";
import { DeleteLinkForm } from "./delete-link-form";
import { linkName } from "./link-name";

export interface DeleteLinkViewProps {
	readonly link: Pick<ShortLinkView, "code" | "title" | "destination">;
	readonly action: FormAction<DeleteAnswer>;
}

/** What deleting a link loses, in order. */
const LOST = [
	m.dashboard_link_delete_lost_codes,
	m.dashboard_link_delete_lost_data,
	m.dashboard_link_delete_lost_code_kept,
] as const;

/**
 * /laburdurak/<code>/ezabatu: deleting a link for good, once asked. It says what is lost, offers to
 * pause the link instead, and deletes only on "Ezabatu betiko".
 */
export function DeleteLinkView({ link, action }: DeleteLinkViewProps) {
	const address = `${SHORT_LINK_PREFIX}${link.code}`;
	return (
		<div className="flex flex-col gap-space-7">
			<a
				href={linkPagePath(link.code)}
				className="inline-flex items-center gap-2 self-start text-[15px] font-bold text-ink no-underline hover:text-violet"
			>
				<Icon name="arrow-left" size={18} />
				{address}
			</a>
			<section className="flex max-w-[720px] flex-col gap-space-5 rounded-[28px] border-firm border-ink bg-surface-raised p-6 sm:p-8">
				<p className="m-0 font-display text-eyebrow text-violet uppercase">
					{m.dashboard_link_delete_eyebrow()}
				</p>
				<h1 className="m-0 font-display text-[length:clamp(26px,3.4vw,36px)] leading-[1.25] font-extrabold tracking-[-0.03em]">
					{m.dashboard_link_delete_title()}
				</h1>
				<p className="m-0 text-body wrap-anywhere">
					<b>{linkName(link)}</b> · {address}
				</p>
				<ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-body text-ink-muted">
					{LOST.map((text) => (
						<li key={text.name}>{text()}</li>
					))}
				</ul>
				<p className="m-0 text-body text-ink-muted">
					{m.dashboard_link_delete_pause_lead()}{" "}
					<a
						href={linkPagePath(link.code)}
						className="font-bold text-ink underline underline-offset-4 hover:text-violet"
					>
						{m.dashboard_link_delete_pause_link()}
					</a>
					{m.dashboard_link_delete_pause_tail()}
				</p>
				<DeleteLinkForm code={link.code} action={action} />
			</section>
		</div>
	);
}
