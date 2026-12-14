import { m } from "@/shared/i18n/paraglide/messages";

/** A link's status: Aktibo on mint, or Etenda dashed. */
export function StatusPill({ active }: { readonly active: boolean }) {
	return (
		<span
			className={`inline-flex items-center gap-1.5 rounded-pill border-[1.5px] border-ink px-2.5 py-0.5 text-[12px] font-bold text-ink ${active ? "bg-mint" : "border-dashed bg-surface-raised"}`}
		>
			<i aria-hidden="true" className="size-[7px] rounded-full bg-ink" />
			{active ? m.dashboard_links_status_active() : m.dashboard_links_status_paused()}
		</span>
	);
}
