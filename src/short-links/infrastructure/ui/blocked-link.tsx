import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";

import { reportHref } from "./paused-link";

export interface BlockedLinkProps {
	/** The blocked link's code, as the redirect Worker put it in the address; anyone can change it. */
	readonly code: string | undefined;
}

/**
 * What a visitor of a blocked short link sees: KODE blocked the link for safety, how to get to
 * KODE, and how to report it. It follows the paused-link page.
 */
export function BlockedLink({ code }: BlockedLinkProps) {
	return (
		<section className="relative flex w-full max-w-[560px] flex-col items-center gap-[18px] rounded-lg border-firm border-ink bg-surface-raised px-space-6 py-[44px] text-center sm:px-10">
			<span
				aria-hidden="true"
				className="absolute -top-[22px] right-7 -rotate-14 rounded-[12px] border-firm border-ink bg-butter px-4 py-2 font-display text-[14px] font-extrabold tracking-[0.08em] uppercase"
			>
				{m.blocked_link_stamp()}
			</span>
			<span className="inline-flex size-16 items-center justify-center rounded-full border-firm border-ink bg-butter">
				<Icon name="warning" size={30} />
			</span>
			<h1 className="m-0 font-display text-[34px] leading-[1.25] font-extrabold tracking-[-0.03em]">
				{m.blocked_link_heading_lead()}{" "}
				<span className="whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-3 underline-offset-[7px] [text-decoration-skip-ink:none]">
					{m.blocked_link_heading_highlight()}
				</span>
			</h1>
			<p className="m-0 text-[17px] leading-[1.6] text-ink-muted">{m.blocked_link_lead()}</p>
			<Button variant="outline" href="/">
				{m.blocked_link_home()}
			</Button>
			<p className="m-0 text-small text-ink-muted">
				{m.blocked_link_report_lead()}{" "}
				<a href={reportHref(code)} className="font-bold text-ink hover:text-violet">
					{m.blocked_link_report()}
				</a>
			</p>
		</section>
	);
}
