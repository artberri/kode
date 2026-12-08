import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CodeForm } from "@/accounts/infrastructure/ui/code-form";
import { EMAIL_CHANGE_PAGE } from "@/accounts/infrastructure/web/paths";
import { settingsCodePageRedirect } from "@/accounts/infrastructure/web/settings-handlers";
import { m } from "@/shared/i18n/paraglide/messages";

import { cookieJar } from "../../../../request-context";
import { completeEmailChange } from "../../../../settings-actions";
import { signedInSession } from "../../../session";
import { SettingsStep } from "../../settings-step";

// /ezarpenak/helbidea/kodea: typing the code sent to the new address, which completes the change.

export function generateMetadata(): Metadata {
	return { title: m.dashboard_settings_email_title(), robots: { index: false } };
}

export default async function EmailChangeCode() {
	await signedInSession();
	const to = settingsCodePageRedirect(await cookieJar());
	if (to !== undefined) {
		redirect(to);
	}
	return (
		<SettingsStep
			title={m.dashboard_settings_email_title()}
			lead={m.dashboard_settings_email_code_lead()}
		>
			<CodeForm
				action={completeEmailChange}
				submitLabel={m.dashboard_settings_email_code_submit()}
				askAgainHref={EMAIL_CHANGE_PAGE}
			/>
		</SettingsStep>
	);
}
