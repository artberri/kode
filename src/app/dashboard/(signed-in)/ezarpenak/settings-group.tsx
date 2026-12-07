import type { ReactNode } from "react";

// The settings page's building blocks, as the `ArbelaEzarpenak` artboard draws them: a group per
// topic, its title and why on the left, a card of rows on the right; one column below `lg`. A new
// setting is a row in a group, or a group of its own once it has more than one action.

interface SettingsGroupProps {
	/** The group's id, which labels its region. */
	readonly id: string;
	readonly title: string;
	readonly description: string;
	/** Its `SettingsRow`s. */
	readonly children: ReactNode;
}

/** A topic of the settings page: a labelled region holding a card of rows. */
export function SettingsGroup({ id, title, description, children }: SettingsGroupProps) {
	const headingId = `${id}-heading`;
	return (
		<section
			aria-labelledby={headingId}
			className="grid gap-3.5 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8"
		>
			<div className="flex flex-col gap-space-2 lg:pt-1.5">
				<h2
					id={headingId}
					className="m-0 font-display text-[20px] leading-[1.3] font-bold tracking-(--text-title--letter-spacing)"
				>
					{title}
				</h2>
				<p className="m-0 text-[15px] leading-normal text-ink-muted">{description}</p>
			</div>
			<div className="divide-y-2 divide-line rounded-[28px] border-firm border-ink bg-surface-raised px-5 lg:px-7">
				{children}
			</div>
		</section>
	);
}

/** One setting: its `SettingText`, then its `SettingAction`, if it has one. */
export function SettingsRow({ children }: { readonly children: ReactNode }) {
	return (
		<div className="flex flex-col items-start gap-3.5 py-[22px] sm:flex-row sm:items-center sm:justify-between sm:gap-space-6">
			{children}
		</div>
	);
}

/** What a row holds: a label and its value, or a description. */
export function SettingText({ children }: { readonly children: ReactNode }) {
	return <div className="flex min-w-0 flex-col gap-space-1">{children}</div>;
}

/** The action that changes a row: on its right from `sm` up, under its text below it. */
export function SettingAction({ children }: { readonly children: ReactNode }) {
	return <div className="flex-none">{children}</div>;
}

/** A row's label, above its value. */
export function SettingLabel({ children }: { readonly children: ReactNode }) {
	return <p className="m-0 text-small font-bold text-ink-subtle">{children}</p>;
}

/** A row's value, under its label. */
export function SettingValue({ children }: { readonly children: ReactNode }) {
	return <p className="m-0 text-[18px] font-bold wrap-anywhere">{children}</p>;
}

/** A row's description, when it has no label. */
export function SettingDescription({ children }: { readonly children: ReactNode }) {
	return (
		<p className="m-0 max-w-[520px] text-[15px] leading-normal text-ink-muted">{children}</p>
	);
}
