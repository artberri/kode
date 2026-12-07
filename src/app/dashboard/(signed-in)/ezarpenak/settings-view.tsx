import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";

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

/** The account: its address, and when it was created. */
function AccountGroup({ email, createdAt }: Pick<SettingsViewProps, "email" | "createdAt">) {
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

/** The account's data: a copy to download. Plan 07 adds deleting it. */
function DataGroup({ exportFileName }: Pick<SettingsViewProps, "exportFileName">) {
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
		</SettingsGroup>
	);
}

/** The settings page: the account, and the data it holds to download. */
export function SettingsView({ email, createdAt, exportFileName }: SettingsViewProps) {
	return (
		<div className="flex flex-col gap-space-9">
			<div className="flex flex-col gap-3.5">
				<SectionHeading>{m.dashboard_nav_settings()}</SectionHeading>
				<p className="m-0 max-w-[620px] text-lead leading-(--text-lead--line-height) text-ink-muted">
					{m.dashboard_settings_lead()}
				</p>
			</div>
			<AccountGroup email={email} createdAt={createdAt} />
			<DataGroup exportFileName={exportFileName} />
		</div>
	);
}
