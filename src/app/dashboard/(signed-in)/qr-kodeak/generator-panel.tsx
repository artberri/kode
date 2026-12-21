import { m } from "@/shared/i18n/paraglide/messages";
import { siteHomeFor } from "@/shared/routing/host-routing";
import { pages } from "@/shared/routing/pages";
import { Button } from "@/shared/ui/button";

/** The QR generator's address on the site: on the app host, a bare path is the dashboard's. */
function generatorUrl(): string {
	const generator = pages.find((page) => page.id === "qr");
	return `${siteHomeFor(process.env.NODE_ENV === "development", process.env["PORT"])}${generator?.eu ?? ""}`;
}

/** The free generator's panel: for a code that never changes, with nothing stored. */
export function GeneratorPanel() {
	return (
		<div className="flex flex-col items-start gap-4 rounded-[28px] border-firm border-ink bg-surface-raised p-5 sm:p-8">
			<p className="m-0 max-w-[60ch] text-body text-ink">
				{m.dashboard_qr_codes_generator_text()}
			</p>
			<Button href={generatorUrl()} variant="outline" icon="arrow-right">
				{m.dashboard_qr_codes_generator_link()}
			</Button>
		</div>
	);
}
