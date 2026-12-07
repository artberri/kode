"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { useMemo } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { DashboardNav } from "@/shared/ui/dashboard-nav";

// The dashboard's sections, by the segment under the signed-in layout. The segment, unlike the
// pathname, doesn't depend on the rewrite that serves the app host from `/dashboard` (0008).
const SECTIONS = [
	{ segment: null, href: "/", icon: "home", label: m.dashboard_nav_home },
	{ segment: "editorea", href: "/editorea", icon: "pencil", label: m.dashboard_nav_editor },
	{ segment: "estatistikak", href: "/estatistikak", icon: "chart", label: m.dashboard_nav_stats },
	{ segment: "ezarpenak", href: "/ezarpenak", icon: "settings", label: m.dashboard_nav_settings },
] as const;

export function SectionNav({ className }: { readonly className?: string }) {
	const segment = useSelectedLayoutSegment();
	const items = useMemo(
		() =>
			SECTIONS.map((section) => ({
				href: section.href,
				icon: section.icon,
				label: section.label(),
				current: section.segment === segment,
			})),
		[segment],
	);
	return (
		<DashboardNav
			label={m.dashboard_nav_label()}
			items={items}
			{...(className === undefined ? {} : { className })}
		/>
	);
}
