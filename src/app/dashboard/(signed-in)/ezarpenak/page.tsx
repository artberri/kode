import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";

import { signedInSession } from "../session";
import { exportFileName } from "./esportatu/data-export";
import { SettingsView } from "./settings-view";

// /ezarpenak: the account's settings. Plan 07 adds changing the address and deleting the account.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_settings(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

export default async function Settings() {
	const session = await signedInSession();
	return (
		<SettingsView
			email={session.email}
			createdAt={session.accountCreatedAt}
			exportFileName={exportFileName(new Date())}
		/>
	);
}
