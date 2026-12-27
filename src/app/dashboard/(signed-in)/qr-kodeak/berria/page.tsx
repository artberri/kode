import type { Metadata } from "next";

import { QR_CODES_PAGE } from "@/qr-code/infrastructure/web/paths";
import { m } from "@/shared/i18n/paraglide/messages";
import { ProposeShortLinkCode } from "@/short-links/application/propose-short-link-code";
import { ShortLinkForm } from "@/short-links/infrastructure/ui/short-link-form";

import { requestContainer } from "../../../container";
import { createQrCode } from "../../../short-link-actions";
import { BackLink } from "../../laburdurak/back-link";
import { signedInSession } from "../../session";

// /qr-kodeak/berria: the new-link form, which saves the link's default design with it and opens
// its QR kodea tab. It is the full form of /laburdurak/berria, with its own lead and button.

export function generateMetadata(): Metadata {
	return { title: m.dashboard_qr_codes_new_title(), robots: { index: false } };
}

export default async function NewQrCode() {
	await signedInSession();
	const { code } = await requestContainer().get(ProposeShortLinkCode).execute();
	return (
		<div className="flex flex-col gap-space-7">
			<BackLink href={QR_CODES_PAGE}>{m.dashboard_qr_codes_back_to_list()}</BackLink>
			<div className="flex flex-col gap-3.5">
				<p className="m-0 font-display text-eyebrow text-violet uppercase">
					{m.dashboard_qr_codes_eyebrow()}
				</p>
				<h1 className="m-0 font-display text-[length:clamp(32px,3.6vw,44px)] leading-[1.3] font-extrabold tracking-[-0.03em]">
					{m.dashboard_qr_codes_new_title_lead()}{" "}
					<span className="whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-3 underline-offset-[7px] [text-decoration-skip-ink:none]">
						{m.dashboard_qr_codes_new_title_highlight()}
					</span>
				</h1>
				<p className="m-0 max-w-[60ch] text-[17px] leading-relaxed">
					{m.dashboard_qr_codes_new_lead()}
				</p>
			</div>
			<div className="max-w-[760px] rounded-[28px] border-firm border-ink bg-surface-raised p-5 sm:p-8">
				<ShortLinkForm
					mode="create"
					action={createQrCode}
					proposedCode={code}
					submitLabel={m.dashboard_qr_codes_new_submit()}
					cancelHref={QR_CODES_PAGE}
					cancelLabel={m.dashboard_qr_codes_new_cancel()}
				/>
			</div>
		</div>
	);
}
