import { m } from "@/shared/i18n/paraglide/messages";
import { OverflowMenu, OverflowMenuLink } from "@/shared/ui/overflow-menu";

import type { ShortLinkView } from "../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../web/link-list-handlers";
import { deleteLinkPagePath, linkPagePath, linkQrPagePath, shortLinkUrl } from "../web/paths";
import { LinkStatusForm } from "./link-status-form";

export interface ShortLinkMenuProps {
	readonly link: Pick<ShortLinkView, "code" | "status">;
	/** The link's name, for the menu's label. */
	readonly name: string;
	/** The Server Actions Eten and Aktibatu post to. */
	readonly pause: FormAction<StatusChangeAnswer<"paused">>;
	readonly resume: FormAction<StatusChangeAnswer<"resumed">>;
}

/** The card's "…" menu: open, edit, its QR code, pause or resume (not for a blocked link), delete. */
export function ShortLinkMenu({ link, name, pause, resume }: ShortLinkMenuProps) {
	return (
		<OverflowMenu label={m.dashboard_links_menu_label({ title: name })}>
			<OverflowMenuLink href={shortLinkUrl(link.code)} icon="external-link" newTab>
				{m.dashboard_links_menu_open()}
			</OverflowMenuLink>
			<OverflowMenuLink href={linkPagePath(link.code)} icon="pencil">
				{m.dashboard_links_menu_edit()}
			</OverflowMenuLink>
			<OverflowMenuLink href={linkQrPagePath(link.code)} icon="qr-code">
				{m.dashboard_links_menu_qr()}
			</OverflowMenuLink>
			{link.status === "active" && (
				<LinkStatusForm action={pause} code={link.code} icon="pause">
					{m.dashboard_links_menu_pause()}
				</LinkStatusForm>
			)}
			{link.status === "paused" && (
				<LinkStatusForm action={resume} code={link.code} icon="play">
					{m.dashboard_links_menu_resume()}
				</LinkStatusForm>
			)}
			<OverflowMenuLink href={deleteLinkPagePath(link.code)} icon="trash">
				{m.dashboard_links_menu_delete()}
			</OverflowMenuLink>
		</OverflowMenu>
	);
}
