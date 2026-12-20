import type { ReactNode } from "react";

import { m } from "@/shared/i18n/paraglide/messages";

import type { ShortLinkView } from "../../application/short-link-view";
import { LinkStatusProvider, type LinkStatusProviderProps } from "./link-status-switch";
import type { LinkThumbnail } from "./link-thumbnail";
import { ShortLinkHeader } from "./short-link-header";
import { type ShortLinkTab, ShortLinkTabs } from "./short-link-tabs";
import { SoonPanel } from "./soon-panel";

export interface LinkTabViewProps {
	readonly link: ShortLinkView;
	/** The Server Actions behind the header's status, as on the Laburdura tab. */
	readonly pause: LinkStatusProviderProps["pause"];
	readonly resume: LinkStatusProviderProps["resume"];
	/** Draws the header's QR thumbnail. */
	readonly thumbnail: LinkThumbnail;
}

/** A tab of a link's page: the link's header, its tabs, and the tab's body. */
export function LinkTabView({
	link,
	pause,
	resume,
	thumbnail,
	tab,
	children,
}: LinkTabViewProps & { readonly tab: ShortLinkTab; readonly children: ReactNode }) {
	return (
		<LinkStatusProvider
			code={link.code}
			active={link.status === "active"}
			blocked={link.status === "blocked"}
			pause={pause}
			resume={resume}
		>
			<ShortLinkHeader link={link} thumbnail={thumbnail} />
			<ShortLinkTabs code={link.code} current={tab} />
			{children}
		</LinkStatusProvider>
	);
}

/** /laburdurak/<code>/estatistikak: the Estatistikak tab, "laster" until the stats (E5). */
export function LinkStatsView(props: LinkTabViewProps) {
	return (
		<LinkTabView {...props} tab="stats">
			<SoonPanel
				icon="chart"
				title={m.dashboard_link_stats_soon_title()}
				text={m.dashboard_link_stats_soon_text()}
			/>
		</LinkTabView>
	);
}
