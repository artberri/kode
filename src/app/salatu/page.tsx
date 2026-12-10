import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { Logo } from "@/shared/ui/logo";
import { ReportForm } from "@/short-links/infrastructure/ui/report-form";
import { REPORT_CODE_PARAM } from "@/short-links/infrastructure/web/paths";

import { COLUMN } from "../column";
import { SiteFooter } from "../site-footer";
import { reportShortLink } from "./report-actions";

export function generateMetadata(): Metadata {
	return {
		title: m.report_title(),
		description: m.report_description(),
		robots: { index: false },
	};
}

/**
 * Reporting a short link that leads somewhere harmful, at kode.eus/salatu, with no account. The
 * paused-link and blocked-link pages pass the code in `?k=`, which prefills the address.
 */
export default async function ReportPage({ searchParams }: PageProps<"/salatu">) {
	const code = (await searchParams)[REPORT_CODE_PARAM];
	const { env } = getCloudflareContext();
	return (
		<>
			<header className={`${COLUMN} py-[22px]`}>
				<Logo href="/" />
			</header>
			<main
				className={`${COLUMN} grid flex-1 grid-cols-1 content-start gap-y-space-9 pt-space-9 pb-[96px] lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-x-[72px]`}
			>
				<div className="flex min-w-0 flex-col gap-[22px]">
					<p className="m-0 font-display text-eyebrow text-violet uppercase">
						{m.report_eyebrow()}
					</p>
					<h1 className="m-0 mb-1.5 font-display text-[length:clamp(36px,4.4vw,56px)] leading-[1.2] font-extrabold tracking-[-0.035em]">
						{m.report_heading_lead()}{" "}
						<span className="whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-4 underline-offset-[10px]">
							{m.report_heading_highlight()}
						</span>
					</h1>
					<p className="m-0 max-w-[520px] text-lead text-ink-muted">{m.report_lead()}</p>
					<p className="m-0 text-small text-ink-muted">{m.report_note()}</p>
				</div>
				<div className="w-full min-w-0 rounded-xl border-firm border-ink bg-surface-raised p-space-6 sm:p-space-8 lg:max-w-[520px]">
					<ReportForm
						action={reportShortLink}
						siteKey={env.TURNSTILE_SITE_KEY}
						initialAddress={typeof code === "string" ? code : ""}
					/>
				</div>
			</main>
			<SiteFooter />
		</>
	);
}
