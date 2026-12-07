import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";

import { SectionHeading } from "../section-heading";

// /estatistikak. Only its heading until the stats epic builds it.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_stats(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

export default function Stats() {
	return <SectionHeading>{m.dashboard_nav_stats()}</SectionHeading>;
}
