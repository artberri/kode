import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";

import type { ShortLinkView } from "../../application/short-link-view";
import { deleteLinkPagePath, SHORT_LINK_PREFIX } from "../web/paths";
import { LinkStatusSwitch } from "./link-status-switch";

export interface LinkStatusGroupProps {
	readonly link: Pick<ShortLinkView, "code" | "status">;
}

const ROW =
	"flex flex-col items-start gap-3.5 py-[22px] sm:flex-row sm:items-center sm:justify-between sm:gap-space-6";
const DESCRIPTION = "m-0 max-w-[520px] text-[15px] leading-normal text-ink-muted";

/**
 * The Laburdura tab's Egoera card, as wide as the form above it: the Aktibo switch, with what a
 * paused link shows, and the way to delete the link, with what deleting loses. A blocked link has
 * no switch: its notice says why. A `LinkStatusProvider` drives the switch.
 */
export function LinkStatusGroup({ link }: LinkStatusGroupProps) {
	const address = `${SHORT_LINK_PREFIX}${link.code}`;
	return (
		<section
			aria-labelledby="link-status-heading"
			className="rounded-[28px] border-firm border-ink bg-surface-raised px-5 pt-5 pb-1.5 sm:px-8 sm:pt-7"
		>
			<h2
				id="link-status-heading"
				className="m-0 font-display text-[20px] leading-[1.3] font-bold tracking-(--text-title--letter-spacing)"
			>
				{m.dashboard_link_status_title()}
			</h2>
			<div className="divide-y-2 divide-line">
				{link.status !== "blocked" && (
					<div className={ROW}>
						<div className="flex min-w-0 flex-col gap-space-1">
							<p className="m-0 text-small font-bold text-ink-subtle">
								{m.dashboard_links_status_active()}
							</p>
							<p id="link-status-pause" className={DESCRIPTION}>
								{m.dashboard_link_status_pause_description()}
							</p>
						</div>
						<LinkStatusSwitch labelHidden describedBy="link-status-pause" />
					</div>
				)}
				<div className={ROW}>
					<p className={DESCRIPTION}>
						{m.dashboard_link_status_delete_description({ address })}
					</p>
					<Button variant="danger" icon="trash" href={deleteLinkPagePath(link.code)}>
						{m.dashboard_link_status_delete()}
					</Button>
				</div>
			</div>
		</section>
	);
}
