import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice, type NoticeTone } from "@/shared/ui/notice";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { StepLabel } from "@/shared/ui/step-label";

import {
	type ExportFormat,
	type ExportQrCodeDependencies,
	type ExportQrCodeInput,
	type ExportQrCodeResult,
	exportQrCode,
} from "../../application/export-qr-code";
import type { ImageRasterizer } from "../../application/image-rasterizer";
import type { QrContent, QrContentType } from "../../domain/qr-content";
import type { QrDesign } from "../../domain/qr-design";

const FORMATS = [
	{ value: "png", label: "PNG" },
	{ value: "svg", label: "SVG" },
	{ value: "webp", label: "WebP" },
] as const satisfies readonly { readonly value: ExportFormat; readonly label: string }[];

const FORMAT_NAMES: Record<ExportFormat, string> = { png: "PNG", svg: "SVG", webp: "WebP" };
/** Each type as people see it in the downloaded file's name: `kode-esteka.png`. */
const TYPE_NAMES: Readonly<Record<QrContentType, () => string>> = {
	link: m.download_name_link,
	text: m.download_name_text,
	phone: m.download_name_phone,
	whatsapp: m.download_name_whatsapp,
	sms: m.download_name_sms,
	email: m.download_name_email,
	wifi: m.download_name_wifi,
	contact: m.download_name_contact,
	event: m.download_name_event,
	location: m.download_name_location,
	social: m.download_name_social,
};

const ALL_FORMATS: readonly ExportFormat[] = [];
const WEBP_OFF: readonly ExportFormat[] = ["webp"];

interface Outcome {
	readonly tone: NoticeTone;
	/** Called when rendering, so the text follows the language. */
	readonly text: () => string;
}

const FAILED: Outcome = { tone: "error", text: m.generator_download_failed };

function outcomeOf(result: ExportQrCodeResult): Outcome {
	if (result.status === "saved") {
		const { fileName } = result;
		return { tone: "success", text: () => m.generator_download_saved({ fileName }) };
	}
	if (result.status === "webp-unsupported") {
		return { tone: "warning", text: m.generator_download_no_webp };
	}
	// The button is disabled without valid content, so only a race gets here.
	return { tone: "error", text: m.generator_download_incomplete };
}

/** Whether the browser can encode WebP; assumed until its canvas says otherwise. */
function useWebpSupport(rasterizer: ImageRasterizer): boolean {
	const [webp, setWebp] = useState(true);
	useEffect(() => {
		let current = true;
		const check = async (): Promise<void> => {
			const supported = await rasterizer.canEncode("webp").catch(() => false);
			if (current) {
				setWebp(supported);
			}
		};
		void check();
		return () => {
			current = false;
		};
	}, [rasterizer]);
	return webp;
}

/** Saves the file, and keeps what happened until the content, design or format changes. */
function useDownload(input: ExportQrCodeInput, dependencies: ExportQrCodeDependencies) {
	const [last, setLast] = useState<{ input: ExportQrCodeInput; outcome: Outcome }>();
	const download = useCallback(() => {
		const save = async (): Promise<void> => {
			const outcome = await exportQrCode(input, dependencies).then(outcomeOf, () => FAILED);
			setLast({ input, outcome });
		};
		void save();
	}, [input, dependencies]);
	return { download, outcome: last?.input === input ? last.outcome : undefined };
}

export interface DownloadStepProps {
	readonly content: QrContent;
	readonly design: QrDesign;
	/** Whether the content is valid, so there is a code to save. */
	readonly ready: boolean;
	readonly preview: ReactNode;
	readonly dependencies: ExportQrCodeDependencies;
}

/** Step 3, "Deskarga": the preview, the format and the download button. */
export function DownloadStep({ content, design, ready, preview, dependencies }: DownloadStepProps) {
	const webp = useWebpSupport(dependencies.rasterizer);
	const [picked, setPicked] = useState<ExportFormat>("png");
	const format = picked === "webp" && !webp ? "png" : picked;
	const typeName = TYPE_NAMES[content.type]();
	const input = useMemo(
		() => ({ content, typeName, design, format }),
		[content, typeName, design, format],
	);
	const { download, outcome } = useDownload(input, dependencies);
	return (
		<fieldset
			aria-labelledby="step-download"
			className="m-0 flex min-w-0 flex-col gap-space-5 border-0 p-0"
		>
			<StepLabel step={3} id="step-download">
				{m.generator_download_step()}
			</StepLabel>
			{preview}
			<SegmentedControl
				name="format"
				legend={m.generator_download_format_legend()}
				items={FORMATS}
				value={format}
				onChange={setPicked}
				disabled={webp ? ALL_FORMATS : WEBP_OFF}
				hint={webp ? undefined : m.generator_download_no_webp()}
				centred
			/>
			<Button size="lg" icon="download" block disabled={!ready} onClick={download}>
				{m.generator_download_button({ format: FORMAT_NAMES[format] })}
			</Button>
			{/* Always on the page, so screen readers announce the message when it arrives. */}
			{/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> may only hold phrasing content, and Notice is a <p> */}
			<div role="status" className="empty:-mt-space-5">
				{outcome !== undefined && (
					<Notice tone={outcome.tone} live={false}>
						{outcome.text()}
					</Notice>
				)}
			</div>
			<p className="m-0 text-center text-small text-ink-muted">
				{m.generator_download_privacy()}
			</p>
		</fieldset>
	);
}
