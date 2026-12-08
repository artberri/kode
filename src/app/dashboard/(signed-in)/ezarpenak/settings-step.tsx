import Link from "next/link";
import type { ReactNode } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Icon } from "@/shared/ui/icon";

import { SectionHeading } from "../section-heading";

interface SettingsStepProps {
	readonly title: string;
	/** What this step asks for, and why. */
	readonly lead: string;
	/** Under the lead, such as a link to do something first. */
	readonly aside?: ReactNode;
	/** The step's form. */
	readonly children: ReactNode;
}

/**
 * A step of a sensitive action, such as typing a code or the new address: the heading and why on
 * the left, the form's card on the right, as the code page lays them out; one column below `lg`.
 * A link with a left arrow leads back to the settings page.
 */
export function SettingsStep({ title, lead, aside, children }: SettingsStepProps) {
	return (
		<div className="flex flex-col gap-space-8">
			<Link
				href="/ezarpenak"
				className="inline-flex items-center gap-space-2 self-start text-[15px] font-bold text-ink underline underline-offset-4 hover:text-violet"
			>
				<Icon name="arrow-left" size={18} />
				{m.dashboard_settings_back()}
			</Link>
			<div className="grid grid-cols-1 gap-space-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-start lg:gap-x-[72px]">
				<div className="flex min-w-0 flex-col gap-3.5">
					<SectionHeading>{title}</SectionHeading>
					<p className="m-0 max-w-[520px] text-lead leading-(--text-lead--line-height) text-ink-muted">
						{lead}
					</p>
					{aside}
				</div>
				<div className="flex min-w-0 flex-col gap-space-6 rounded-xl border-firm border-ink bg-surface-raised p-space-6 sm:p-space-8">
					{children}
				</div>
			</div>
		</div>
	);
}
