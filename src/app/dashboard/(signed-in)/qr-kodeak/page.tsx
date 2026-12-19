import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { siteHomeFor } from "@/shared/routing/host-routing";
import { pages } from "@/shared/routing/pages";
import { Button } from "@/shared/ui/button";
import { SoonPanel } from "@/short-links/infrastructure/ui/soon-panel";

import { SectionHeading } from "../section-heading";

// /qr-kodeak: the dynamic QR codes, "laster" until E3 builds them. Until then it sends a person who
// needs a QR code to the free generator, on the site's host.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_qr_codes(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

/** The QR generator's address on the site: on the app host, a bare path is the dashboard's. */
function generatorUrl(): string {
	const generator = pages.find((page) => page.id === "qr");
	return `${siteHomeFor(process.env.NODE_ENV === "development", process.env["PORT"])}${generator?.eu ?? ""}`;
}

export default function QrCodes() {
	return (
		<div className="flex flex-col gap-space-7">
			<SectionHeading>{m.dashboard_nav_qr_codes()}</SectionHeading>
			<SoonPanel
				icon="qr-code"
				title={m.dashboard_qr_codes_soon_title()}
				text={m.dashboard_qr_codes_soon_text()}
			/>
			<div className="flex flex-col items-start gap-4 rounded-[28px] border-firm border-ink bg-surface-raised p-5 sm:p-8">
				<p className="m-0 max-w-[60ch] text-body text-ink">
					{m.dashboard_qr_codes_generator_text()}
				</p>
				<Button href={generatorUrl()} variant="outline" icon="arrow-right">
					{m.dashboard_qr_codes_generator_link()}
				</Button>
			</div>
		</div>
	);
}
