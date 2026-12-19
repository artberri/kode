import { m } from "@/shared/i18n/paraglide/messages";

import type { ShortLinkStatus } from "../../domain/short-link";

const LOOKS = {
	active: { box: "bg-mint", label: () => m.dashboard_links_status_active() },
	paused: {
		box: "border-dashed bg-surface-raised",
		label: () => m.dashboard_links_status_paused(),
	},
	blocked: { box: "bg-butter", label: () => m.dashboard_links_status_blocked() },
} as const satisfies Record<
	ShortLinkStatus,
	{ readonly box: string; readonly label: () => string }
>;

/** A link's status: Aktibo on mint, Etenda dashed, or Blokeatuta on butter. */
export function StatusPill({ status }: { readonly status: ShortLinkStatus }) {
	const { box, label } = LOOKS[status];
	return (
		<span
			className={`inline-flex items-center gap-1.5 rounded-pill border-[1.5px] border-ink px-2.5 py-0.5 text-[12px] font-bold text-ink ${box}`}
		>
			<i aria-hidden="true" className="size-[7px] rounded-full bg-ink" />
			{label()}
		</span>
	);
}
