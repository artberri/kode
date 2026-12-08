import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CodeForm } from "@/accounts/infrastructure/ui/code-form";
import { SETTINGS_PAGE } from "@/accounts/infrastructure/web/paths";
import {
	NEXT_FIELD,
	nextPage,
	settingsCodePageRedirect,
} from "@/accounts/infrastructure/web/settings-handlers";
import { m } from "@/shared/i18n/paraglide/messages";

import { cookieJar } from "../../../request-context";
import { completeReauthentication } from "../../../settings-actions";
import { signedInSession } from "../../session";
import { SettingsStep } from "../settings-step";

// /ezarpenak/kodea: typing the code the re-authentication check sent to the account's address,
// before the sensitive action its `ondoren` query names.

export function generateMetadata(): Metadata {
	return { title: m.dashboard_reauthentication_title(), robots: { index: false } };
}

export default async function ReauthenticationCode({
	searchParams,
}: PageProps<"/dashboard/ezarpenak/kodea">) {
	await signedInSession();
	const to = settingsCodePageRedirect(await cookieJar());
	const next = (await searchParams)[NEXT_FIELD];
	const step = typeof next === "string" ? next : "";
	// A step that leads nowhere but back to settings has nothing to check for.
	if (to !== undefined || nextPage(step) === SETTINGS_PAGE) {
		redirect(SETTINGS_PAGE);
	}
	return (
		<SettingsStep
			title={m.dashboard_reauthentication_title()}
			lead={m.dashboard_reauthentication_lead()}
		>
			<CodeForm
				action={completeReauthentication}
				submitLabel={m.dashboard_reauthentication_submit()}
				askAgainHref={SETTINGS_PAGE}
				nextStep={step}
			/>
		</SettingsStep>
	);
}
