import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";

import { SectionHeading } from "../section-heading";

// /editorea: the bio page editor. Only its heading until the bio pages epic builds it.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_editor(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

export default function Editor() {
	return <SectionHeading>{m.dashboard_nav_editor()}</SectionHeading>;
}
