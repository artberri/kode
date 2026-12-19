import { m } from "@/shared/i18n/paraglide/messages";

/** "laster": a part that comes in a later epic, dashed and grey so it reads as not there yet. */
export function SoonTag() {
	return (
		<span className="inline-flex items-center rounded-pill border-[1.5px] border-dashed border-line-strong bg-surface-raised px-2.5 py-0.5 text-[12px] font-bold text-ink-subtle">
			{m.dashboard_soon()}
		</span>
	);
}
