import { m } from "@/shared/i18n/paraglide/messages";
import { type SectionTab, SectionTabs } from "@/shared/ui/section-tabs";

import { linkPagePath, linkQrPagePath, linkStatsPagePath } from "../web/paths";

/** Which of a link's pages is shown. */
export type ShortLinkTab = "link" | "qr" | "stats";

function tabsOf(code: string, current: ShortLinkTab): readonly SectionTab[] {
	return [
		{
			href: linkPagePath(code),
			label: m.dashboard_link_tab_link(),
			icon: "link",
			current: current === "link",
		},
		{
			href: linkQrPagePath(code),
			label: m.dashboard_link_tab_qr(),
			icon: "qr-code",
			current: current === "qr",
		},
		{
			href: linkStatsPagePath(code),
			label: m.dashboard_link_tab_stats(),
			icon: "chart",
			current: current === "stats",
		},
	];
}

/** The link page's tabs, as links: Laburdura, QR kodea and Estatistikak, the current one marked. */
export function ShortLinkTabs({
	code,
	current,
}: {
	readonly code: string;
	readonly current: ShortLinkTab;
}) {
	return <SectionTabs label={m.dashboard_link_tabs_label()} items={tabsOf(code, current)} />;
}
