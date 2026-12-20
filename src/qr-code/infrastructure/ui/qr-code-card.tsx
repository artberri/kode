import type { ReactNode } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";

import type { QrDesign } from "../../domain/qr-design";
import { LinkQrThumbnail } from "./link-qr-thumbnail";
import { QrCodeDownload } from "./qr-code-download";
import type { QrAdapterProps } from "./qr-designer";

/** One dynamic QR code in the list, from the link it belongs to. */
export interface QrCodeEntry {
	/** The link's code. */
	readonly code: string;
	/** What names the link to its owner. */
	readonly name: string;
	readonly destination: string;
	/** The design saved for the link. */
	readonly design: QrDesign;
	/** The link's QR kodea tab. */
	readonly designHref: string;
	/** The link's status, drawn by the caller. */
	readonly status: ReactNode;
	/** A blocked link's code can't be downloaded. */
	readonly blocked: boolean;
}

/**
 * One dynamic QR code: its thumbnail in the saved design, the link's name, destination and
 * status, its scans "laster", "Deskargatu" and "Diseinua".
 */
export function QrCodeCard({
	code,
	name,
	destination,
	design,
	designHref,
	status,
	blocked,
	...adapters
}: QrCodeEntry & QrAdapterProps) {
	return (
		<article className="grid grid-cols-1 gap-3 rounded-[28px] border-firm border-ink bg-surface-raised p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:px-[22px] sm:py-5">
			<div className="flex min-w-0 items-center gap-4">
				<LinkQrThumbnail
					code={code}
					href={designHref}
					label={m.dashboard_link_qr_thumbnail({ name })}
					size={96}
					design={design}
				/>
				<div className="flex min-w-0 flex-col gap-1.5">
					<h3 className="m-0 truncate text-[16px] font-bold sm:text-[18px]">{name}</h3>
					<p className="m-0 flex min-w-0 items-center gap-1.5 text-[13px] text-ink-muted sm:text-small">
						<Icon name="arrow-right" size={14} />
						<span title={destination} className="min-w-0 truncate">
							{destination}
						</span>
					</p>
					<div className="flex flex-wrap items-center gap-2.5 text-[13px] text-ink-muted">
						{status}
						<span>{m.dashboard_qr_codes_scans_soon()}</span>
					</div>
				</div>
			</div>
			<div className="flex flex-wrap items-start gap-2.5">
				<QrCodeDownload
					{...adapters}
					code={code}
					name={name}
					design={design}
					disabled={blocked}
				/>
				<Button href={designHref} variant="outline" icon="pencil">
					<span aria-hidden="true">{m.dashboard_qr_codes_design()}</span>
					<span className="sr-only">{m.dashboard_qr_codes_design_name({ name })}</span>
				</Button>
			</div>
		</article>
	);
}
