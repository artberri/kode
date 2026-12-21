"use client";

import { useCallback, useMemo, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/notice";

import { exportQrCode } from "../../application/export-qr-code";
import { linkQrPayload } from "../../domain/link-qr-payload";
import type { QrDesign } from "../../domain/qr-design";
import { BROWSER_ADAPTERS } from "./browser-adapters";
import type { QrAdapterProps } from "./qr-designer";

export interface QrCodeDownloadProps extends QrAdapterProps {
	/** The link's code: names the file, `kode-<code>.png`, and is what the code holds. */
	readonly code: string;
	/** The link's name, for the button's accessible name. */
	readonly name: string;
	/** The design the file is drawn in. */
	readonly design: QrDesign;
	/** A blocked link's code can't be downloaded. */
	readonly disabled: boolean;
}

type Outcome = "saved" | "failed";

const FAILED = { kind: "failed", file: "" } as const;

/** Downloads the code as a PNG on demand, and keeps what came of the last try. */
function useQrCodeDownload({
	code,
	design,
	rasterizer = BROWSER_ADAPTERS.rasterizer,
	saver = BROWSER_ADAPTERS.saver,
	outliner = BROWSER_ADAPTERS.outliner,
}: Pick<QrCodeDownloadProps, "code" | "design" | "rasterizer" | "saver" | "outliner">) {
	const [outcome, setOutcome] = useState<{ readonly kind: Outcome; readonly file: string }>();
	const [pending, setPending] = useState(false);
	const dependencies = useMemo(
		() => ({ encoder: BROWSER_ADAPTERS.encoder, rasterizer, saver, outliner }),
		[rasterizer, saver, outliner],
	);
	const download = useCallback(() => {
		const run = async (): Promise<void> => {
			setPending(true);
			const result = await exportQrCode(
				{
					content: {
						type: "payload",
						payload: linkQrPayload(code),
						mode: "alphanumeric",
					},
					typeName: code,
					design,
					format: "png",
				},
				dependencies,
			).then(
				(done) =>
					done.status === "saved"
						? ({ kind: "saved", file: done.fileName } as const)
						: FAILED,
				() => FAILED,
			);
			setPending(false);
			setOutcome(result);
		};
		void run();
	}, [code, design, dependencies]);
	return { outcome, pending, download };
}

/**
 * "Deskargatu" on a card: the link's code as a PNG in its saved design. The frame font loads on
 * the click, never when the card appears, so a list of 50 cards fetches nothing.
 */
export function QrCodeDownload({ name, disabled, ...rest }: QrCodeDownloadProps) {
	const { outcome, pending, download } = useQrCodeDownload(rest);
	return (
		<div className="flex flex-col gap-2">
			<Button
				variant="outline"
				icon="download"
				disabled={disabled}
				pending={pending}
				onClick={download}
			>
				<span aria-hidden="true">{m.dashboard_qr_codes_download()}</span>
				<span className="sr-only">{m.dashboard_qr_codes_download_name({ name })}</span>
			</Button>
			{/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> may only hold phrasing content, and Notice is a <p> */}
			<div role="status" className="empty:hidden">
				{outcome?.kind === "saved" && (
					<Notice tone="success" live={false}>
						{m.generator_download_saved({ fileName: outcome.file })}
					</Notice>
				)}
				{outcome?.kind === "failed" && (
					<Notice tone="error" live={false}>
						{m.generator_download_failed()}
					</Notice>
				)}
			</div>
		</div>
	);
}
