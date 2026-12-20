import { m } from "@/shared/i18n/paraglide/messages";
import { Notice } from "@/shared/ui/notice";

import type { ShortLinkView } from "../../application/short-link-view";
import type { LinkPageNotice } from "../web/paths";
import { LinkStatusGroup } from "./link-status-group";
import { LinkStatusProvider, type LinkStatusProviderProps } from "./link-status-switch";
import type { LinkThumbnail } from "./link-thumbnail";
import { ShortLinkForm, type ShortLinkFormProps } from "./short-link-form";
import { ShortLinkHeader } from "./short-link-header";
import { ShortLinkTabs } from "./short-link-tabs";

export interface LinkPageViewProps {
	readonly link: ShortLinkView;
	/** What the page announces: the link was just created, or its changes saved. */
	readonly notice: LinkPageNotice | undefined;
	readonly edit: ShortLinkFormProps["action"];
	readonly pause: LinkStatusProviderProps["pause"];
	readonly resume: LinkStatusProviderProps["resume"];
	/** Draws the header's QR thumbnail. */
	readonly thumbnail: LinkThumbnail;
}

const NOTICES: { readonly [Notice in LinkPageNotice]: () => string } = {
	created: m.dashboard_link_created,
	saved: m.dashboard_link_saved,
};

/**
 * /laburdurak/<code>, its Laburdura tab: the link's header, its tabs, the edit form, and the
 * Egoera group to pause or delete it.
 */
export function LinkPageView({ link, notice, edit, pause, resume, thumbnail }: LinkPageViewProps) {
	return (
		<LinkStatusProvider
			code={link.code}
			active={link.status === "active"}
			blocked={link.status === "blocked"}
			pause={pause}
			resume={resume}
		>
			{notice !== undefined && <Notice tone="success">{NOTICES[notice]()}</Notice>}
			{link.status === "blocked" && (
				<Notice tone="warning">{m.dashboard_link_blocked_notice()}</Notice>
			)}
			<ShortLinkHeader link={link} thumbnail={thumbnail} />
			<ShortLinkTabs code={link.code} current="link" />
			<div className="rounded-[28px] border-firm border-ink bg-surface-raised p-5 sm:p-8">
				<ShortLinkForm mode="edit" action={edit} link={link} />
			</div>
			<LinkStatusGroup link={link} />
		</LinkStatusProvider>
	);
}
