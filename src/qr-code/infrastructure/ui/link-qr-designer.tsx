"use client";

import { useCallback, useMemo } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Notice } from "@/shared/ui/notice";

import { linkQrPayload } from "../../domain/link-qr-payload";
import { QrDesigner, type QrAdapterProps } from "./qr-designer";

export interface LinkQrDesignerProps extends QrAdapterProps {
	/** The link's code. */
	readonly code: string;
	/** The link's name, for the preview's accessible name. */
	readonly name: string;
	/** The host of the link's destination, where a scan lands. */
	readonly destinationHost: string;
	/** Whether the code can be downloaded: not while the link is blocked. */
	readonly downloadable: boolean;
	/** Where a blocked link's code leads, as people read it. */
	readonly blockedPage: string;
}

/**
 * A short link's QR code, designed and downloaded on the link's QR kodea tab: the address it holds,
 * then the generator's designer on the default design. A blocked link's code can be designed but
 * not downloaded.
 */
export function LinkQrDesigner({
	code,
	name,
	destinationHost,
	downloadable,
	blockedPage,
	...adapters
}: LinkQrDesignerProps) {
	const address = linkQrPayload(code);
	const source = useMemo(
		() => ({ type: "payload", payload: linkQrPayload(code), mode: "alphanumeric" }) as const,
		[code],
	);
	const previewLabel = useCallback(() => m.dashboard_link_qr_label({ name }), [name]);
	return (
		<div className="flex flex-col gap-space-5">
			<p className="m-0 max-w-[70ch] text-body wrap-anywhere text-ink">
				{m.dashboard_link_qr_address({ address })}
			</p>
			{!downloadable && (
				<Notice tone="warning">{m.dashboard_link_qr_blocked({ page: blockedPage })}</Notice>
			)}
			<QrDesigner
				{...adapters}
				label={m.dashboard_link_qr_label({ name })}
				source={source}
				fileBase={code}
				privacy={m.dashboard_link_qr_opens({ host: destinationHost })}
				previewLabel={previewLabel}
				downloadDisabled={!downloadable}
			/>
		</div>
	);
}
