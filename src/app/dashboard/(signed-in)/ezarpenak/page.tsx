import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";

import { SectionHeading } from "../section-heading";

// /ezarpenak: the account's settings. Only its heading until plan 06 builds it.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_settings(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

export default function Settings() {
	return <SectionHeading>{m.dashboard_nav_settings()}</SectionHeading>;
}
