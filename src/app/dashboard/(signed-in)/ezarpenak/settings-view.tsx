import type { StartCheckButtonProps } from "@/accounts/infrastructure/ui/start-check-button";
import { StartCheckButton } from "@/accounts/infrastructure/ui/start-check-button";
import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/notice";

import { SectionHeading } from "../section-heading";
import { EXPORT_PATH, TIME_ZONE } from "./esportatu/data-export";
import {
	SettingAction,
	SettingDescription,
	SettingLabel,
	SettingsGroup,
	SettingsRow,
	SettingText,
	SettingValue,
} from "./settings-group";

interface SettingsViewProps {
	readonly email: string;
	readonly createdAt: Date;
	/** The name the export's file will have, shown under its link. */
	readonly exportFileName: string;
	/** Whether the page was reached right after the address changed, which it then says. */
	readonly emailChanged: boolean;
	/** The Server Action the address row's button posts to, which starts the change. */
	readonly changeEmail: StartCheckButtonProps["action"];
	/** The Server Action the delete row's button posts to, which starts the deletion. */
	readonly deleteAccount: StartCheckButtonProps["action"];
}

/** A date as Basque writes it in figures: 2026/12/07. */
function basqueDate(date: Date): string {
	return new Intl.DateTimeFormat("eu", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		timeZone: TIME_ZONE,
	}).format(date);
}

/** The account: its address, which can be changed, and when it was created. */
function AccountGroup({
	email,
	createdAt,
	changeEmail,
}: Pick<SettingsViewProps, "email" | "createdAt" | "changeEmail">) {
	return (
		<SettingsGroup
			id="account"
			title={m.dashboard_settings_account_title()}
			description={m.dashboard_settings_account_description()}
		>
			<SettingsRow>
				<SettingText>
					<SettingLabel>{m.dashboard_settings_email_label()}</SettingLabel>
					<SettingValue>{email}</SettingValue>
				</SettingText>
				<SettingAction>
					<StartCheckButton action={changeEmail}>
						{m.dashboard_settings_email_change_button()}
					</StartCheckButton>
				</SettingAction>
			</SettingsRow>
			<SettingsRow>
				<SettingText>
					<SettingLabel>{m.dashboard_settings_created_label()}</SettingLabel>
					<SettingValue>
						<time dateTime={createdAt.toISOString()}>{basqueDate(createdAt)}</time>
					</SettingValue>
				</SettingText>
			</SettingsRow>
		</SettingsGroup>
	);
}

/** The account's data: a copy to download, or everything deleted with the account. */
function DataGroup({
	exportFileName,
	deleteAccount,
}: Pick<SettingsViewProps, "exportFileName" | "deleteAccount">) {
	return (
		<SettingsGroup
			id="data"
			title={m.dashboard_settings_data_title()}
			description={m.dashboard_settings_data_description()}
		>
			<SettingsRow>
				<SettingText>
					<SettingDescription>
						{m.dashboard_settings_export_description()}
					</SettingDescription>
					<span className="mt-space-1 self-start rounded-xs border-[1.5px] border-dashed border-line-strong bg-surface px-2.5 py-0.5 font-mono text-code text-ink">
						{exportFileName}
					</span>
				</SettingText>
				<SettingAction>
					<Button href={EXPORT_PATH} variant="outline" icon="download">
						{m.dashboard_settings_export_button()}
					</Button>
				</SettingAction>
			</SettingsRow>
			<SettingsRow>
				<SettingText>
					<SettingDescription>
						{m.dashboard_settings_delete_description()}
					</SettingDescription>
				</SettingText>
				<SettingAction>
					<StartCheckButton action={deleteAccount} variant="danger" icon="trash">
						{m.dashboard_settings_delete_button()}
					</StartCheckButton>
				</SettingAction>
			</SettingsRow>
		</SettingsGroup>
	);
}

/** The settings page: the account, and the data it holds to download or delete. */
export function SettingsView({
	email,
	createdAt,
	exportFileName,
	emailChanged,
	changeEmail,
	deleteAccount,
}: SettingsViewProps) {
	return (
		<div className="flex flex-col gap-space-9">
			<div className="flex flex-col gap-3.5">
				<SectionHeading>{m.dashboard_nav_settings()}</SectionHeading>
				<p className="m-0 max-w-[620px] text-lead leading-(--text-lead--line-height) text-ink-muted">
					{m.dashboard_settings_lead()}
				</p>
			</div>
			{emailChanged && <Notice tone="success">{m.dashboard_settings_email_changed()}</Notice>}
			<AccountGroup email={email} createdAt={createdAt} changeEmail={changeEmail} />
			<DataGroup exportFileName={exportFileName} deleteAccount={deleteAccount} />
		</div>
	);
}
