import { m } from "@/shared/i18n/paraglide/messages";

import type { ShortLinkView } from "../../application/short-link-view";
import { LinkStatusProvider, type LinkStatusProviderProps } from "./link-status-switch";
import { ShortLinkHeader } from "./short-link-header";
import { type ShortLinkTab, ShortLinkTabs } from "./short-link-tabs";
import { SoonPanel, type SoonPanelProps } from "./soon-panel";

export interface LinkSoonViewProps {
	readonly link: ShortLinkView;
	/** The Server Actions behind the header's status, as on the Laburdura tab. */
	readonly pause: LinkStatusProviderProps["pause"];
	readonly resume: LinkStatusProviderProps["resume"];
}

/** A tab of a link's page that a later epic fills: the link's header, its tabs, and what comes. */
function LinkSoonView({
	link,
	pause,
	resume,
	tab,
	icon,
	title,
	text,
}: LinkSoonViewProps & SoonPanelProps & { readonly tab: ShortLinkTab }) {
	return (
		<LinkStatusProvider
			code={link.code}
			active={link.status === "active"}
			blocked={link.status === "blocked"}
			pause={pause}
			resume={resume}
		>
			<ShortLinkHeader link={link} />
			<ShortLinkTabs code={link.code} current={tab} />
			<SoonPanel icon={icon} title={title} text={text} />
		</LinkStatusProvider>
	);
}

/** /laburdurak/<code>/qr: the QR kodea tab, "laster" until the dynamic QR codes (E3). */
export function LinkQrView(props: LinkSoonViewProps) {
	return (
		<LinkSoonView
			{...props}
			tab="qr"
			icon="qr-code"
			title={m.dashboard_link_qr_soon_title()}
			text={m.dashboard_link_qr_soon_text()}
		/>
	);
}

/** /laburdurak/<code>/estatistikak: the Estatistikak tab, "laster" until the stats (E5). */
export function LinkStatsView(props: LinkSoonViewProps) {
	return (
		<LinkSoonView
			{...props}
			tab="stats"
			icon="chart"
			title={m.dashboard_link_stats_soon_title()}
			text={m.dashboard_link_stats_soon_text()}
		/>
	);
}
