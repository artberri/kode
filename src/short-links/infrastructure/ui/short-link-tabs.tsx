import { m } from "@/shared/i18n/paraglide/messages";
import { type SectionTab, SectionTabs } from "@/shared/ui/section-tabs";

import { linkPagePath } from "../web/paths";

/**
 * The tabs of a link's page. Only Laburdura for now: QR kodea and Estatistikak join with their
 * pages (plan 06, phase 3), so no tab leads nowhere.
 */
function tabsOf(code: string): readonly SectionTab[] {
	return [
		{
			href: linkPagePath(code),
			label: m.dashboard_link_tab_link(),
			icon: "link",
			current: true,
		},
	];
}

/** The link page's tabs, as links, the current one marked. */
export function ShortLinkTabs({ code }: { readonly code: string }) {
	return <SectionTabs label={m.dashboard_link_tabs_label()} items={tabsOf(code)} />;
}
