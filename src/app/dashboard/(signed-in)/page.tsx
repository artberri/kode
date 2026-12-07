import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";

import { SectionHeading } from "./section-heading";

// Hasiera, the app host's root: next.config.ts rewrites every path there to this segment
// (docs/decisions/0008). Only its heading until the dashboard's epics fill it.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_home(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

export default function Home() {
	return <SectionHeading>{m.dashboard_nav_home()}</SectionHeading>;
}
