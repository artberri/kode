import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { ProposeShortLinkCode } from "@/short-links/application/propose-short-link-code";
import { ShortLinkForm } from "@/short-links/infrastructure/ui/short-link-form";
import { LINKS_PAGE } from "@/short-links/infrastructure/web/paths";

import { requestContainer } from "../../../container";
import { createShortLink } from "../../../short-link-actions";
import { signedInSession } from "../../session";
import { BackLink } from "../back-link";

// /laburdurak/berria: the full form, for a link with a code, a title or a campaign of the
// person's choosing. The code field starts with a random code, drawn for each page load.

export function generateMetadata(): Metadata {
	return { title: m.dashboard_links_new_title(), robots: { index: false } };
}

export default async function NewShortLink() {
	await signedInSession();
	const { code } = await requestContainer().get(ProposeShortLinkCode).execute();
	return (
		<div className="flex flex-col gap-space-7">
			<BackLink href={LINKS_PAGE}>{m.dashboard_links_back_to_list()}</BackLink>
			<div className="flex flex-col gap-3.5">
				<p className="m-0 font-display text-eyebrow text-violet uppercase">
					{m.dashboard_links_eyebrow()}
				</p>
				<h1 className="m-0 font-display text-[length:clamp(32px,3.6vw,44px)] leading-[1.3] font-extrabold tracking-[-0.03em]">
					{m.dashboard_links_new_title_lead()}{" "}
					<span className="whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-3 underline-offset-[7px] [text-decoration-skip-ink:none]">
						{m.dashboard_links_new_title_highlight()}
					</span>
				</h1>
			</div>
			<div className="max-w-[760px] rounded-[28px] border-firm border-ink bg-surface-raised p-5 sm:p-8">
				<ShortLinkForm mode="create" action={createShortLink} proposedCode={code} />
			</div>
		</div>
	);
}
