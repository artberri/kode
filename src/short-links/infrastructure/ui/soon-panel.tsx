import { useId } from "react";

import { Icon, type IconName } from "@/shared/ui/icon";

import { SoonTag } from "./soon-tag";

export interface SoonPanelProps {
	readonly icon: IconName;
	readonly title: string;
	/** What the part will do once it comes. */
	readonly text: string;
}

/**
 * Stands where a part of the dashboard will be once a later epic builds it: says what is coming,
 * marked "laster", with no control that would seem to work.
 */
export function SoonPanel({ icon, title, text }: SoonPanelProps) {
	const heading = useId();
	return (
		<section
			aria-labelledby={heading}
			className="flex flex-col items-start gap-3 rounded-[28px] border-firm border-ink bg-surface-raised p-5 sm:p-8"
		>
			<span className="flex size-14 items-center justify-center rounded-full border-firm border-ink bg-lilac text-ink">
				<Icon name={icon} size={26} />
			</span>
			<SoonTag />
			<h2 id={heading} className="m-0 font-display text-title font-extrabold text-ink">
				{title}
			</h2>
			<p className="m-0 max-w-[60ch] text-body text-ink-muted">{text}</p>
		</section>
	);
}
