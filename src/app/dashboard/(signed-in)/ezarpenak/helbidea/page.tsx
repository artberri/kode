import type { Metadata } from "next";

import { EmailChangeForm } from "@/accounts/infrastructure/ui/email-change-form";
import { m } from "@/shared/i18n/paraglide/messages";

import { requestEmailChange } from "../../../settings-actions";
import { signedInSession } from "../../session";
import { SettingsStep } from "../settings-step";

// /ezarpenak/helbidea: the new address, once the re-authentication check passed. Posting it past
// the check's 10 minutes says so, and leads back to settings to start again.

export function generateMetadata(): Metadata {
	return { title: m.dashboard_settings_email_title(), robots: { index: false } };
}

export default async function EmailChange() {
	await signedInSession();
	return (
		<SettingsStep
			title={m.dashboard_settings_email_title()}
			lead={m.dashboard_settings_email_lead()}
		>
			<EmailChangeForm action={requestEmailChange} />
		</SettingsStep>
	);
}
