import type { Metadata } from "next";

import { DeleteAccountForm } from "@/accounts/infrastructure/ui/delete-account-form";
import { m } from "@/shared/i18n/paraglide/messages";
import { Icon } from "@/shared/ui/icon";

import { deleteAccount } from "../../../delete-account-actions";
import { signedInSession } from "../../session";
import { EXPORT_PATH } from "../esportatu/data-export";
import { SettingsStep } from "../settings-step";

// /ezarpenak/ezabatu: deleting the account, once the re-authentication check passed, with the
// account's address typed to confirm. Posting it past the check's 10 minutes says so, and leads
// back to settings to start again.

/** A link to the data's download, to take before deleting it. */
function ExportFirstLink() {
	return (
		<a
			href={EXPORT_PATH}
			className="inline-flex items-center gap-space-2 self-start text-[15px] font-bold text-ink underline underline-offset-4 hover:text-violet"
		>
			<Icon name="download" size={18} />
			{m.dashboard_settings_delete_export_link()}
		</a>
	);
}

// Built once: the link calls its copy when it renders.
const EXPORT_FIRST = <ExportFirstLink />;

export function generateMetadata(): Metadata {
	return { title: m.dashboard_settings_delete_title(), robots: { index: false } };
}

export default async function DeleteAccount() {
	await signedInSession();
	return (
		<SettingsStep
			title={m.dashboard_settings_delete_title()}
			lead={m.dashboard_settings_delete_lead()}
			aside={EXPORT_FIRST}
		>
			<DeleteAccountForm action={deleteAccount} />
		</SettingsStep>
	);
}
