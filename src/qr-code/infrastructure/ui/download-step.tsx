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
import type { FixedPayload, QrContent, QrContentType } from "../../domain/qr-content";
import type { QrDesign } from "../../domain/qr-design";

const FORMATS = [
	{ value: "png", label: "PNG" },
	{ value: "svg", label: "SVG" },
	{ value: "webp", label: "WebP" },
] as const satisfies readonly { readonly value: ExportFormat; readonly label: string }[];

const FORMAT_NAMES: Record<ExportFormat, string> = { png: "PNG", svg: "SVG", webp: "WebP" };
/** Each type as people see it in the downloaded file's name: `kode-esteka.png`. */
export const TYPE_NAMES: Readonly<Record<QrContentType, () => string>> = {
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
function useDownload(
	input: ExportQrCodeInput,
	dependencies: ExportQrCodeDependencies,
	beforeDownload: BeforeDownload | undefined,
) {
	const [last, setLast] = useState<{
		input: ExportQrCodeInput;
		outcome: Outcome;
		kept: boolean;
	}>();
	const download = useCallback(() => {
		const save = async (): Promise<void> => {
			// The file downloads whether or not the design was kept: the person asked for the file.
			const kept = (await beforeDownload?.(input.design).catch(() => false)) ?? true;
			const outcome = await exportQrCode(input, dependencies).then(outcomeOf, () => FAILED);
			setLast({ input, outcome, kept });
		};
		void save();
	}, [input, dependencies, beforeDownload]);
	const shown = last?.input === input ? last : undefined;
	return { download, outcome: shown?.outcome, notKept: shown?.kept === false };
}

/** The chosen format, whether WebP is on offer, and the download with what came of it. */
function useExport(
	{
		content,
		fileBase,
		design,
	}: {
		readonly content: QrContent | FixedPayload;
		readonly fileBase: string;
		readonly design: QrDesign;
	},
	dependencies: ExportQrCodeDependencies,
	beforeDownload: BeforeDownload | undefined,
) {
	const webp = useWebpSupport(dependencies.rasterizer);
	const [picked, setPicked] = useState<ExportFormat>("png");
	const format = picked === "webp" && !webp ? "png" : picked;
	const input = useMemo(
		() => ({ content, typeName: fileBase, design, format }),
		[content, fileBase, design, format],
	);
	return { webp, format, setPicked, ...useDownload(input, dependencies, beforeDownload) };
}

/** Runs before a download with the design shown; `false` when it couldn't keep the design. */
export type BeforeDownload = (design: QrDesign) => Promise<boolean>;

/** What came of the download, always on the page so screen readers announce it when it arrives. */
function DownloadOutcome({
	outcome,
	notKept,
}: {
	readonly outcome: Outcome | undefined;
	readonly notKept: boolean;
}) {
	return (
		// oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> may only hold phrasing content, and Notice is a <p>
		<div role="status" className="empty:-mt-space-5">
			{outcome !== undefined && (
				<Notice tone={outcome.tone} live={false}>
					{outcome.text()}
				</Notice>
			)}
			{notKept && (
				<Notice tone="warning" live={false}>
					{m.dashboard_link_qr_download_not_saved()}
				</Notice>
			)}
		</div>
	);
}

export interface DownloadStepProps {
	readonly content: QrContent | FixedPayload;
	/** Names the files: `kode-<fileBase>.<format>`. */
	readonly fileBase: string;
	readonly design: QrDesign;
	/** Whether the content is valid, so there is a code to save. */
	readonly ready: boolean;
	readonly preview: ReactNode;
	/** The line under the button about what happens to the code. */
	readonly privacy: ReactNode;
	/** The step's number, or none when the download isn't part of a numbered flow. */
	readonly step?: number | undefined;
	readonly dependencies: ExportQrCodeDependencies;
	/** Keeps the design before the file downloads: a short link's "Gorde diseinua". */
	readonly beforeDownload?: BeforeDownload | undefined;
	/** Under the download button: the save control of a short link's design. */
	readonly beside?: ReactNode;
}

/** "Deskarga": the preview, the format and the download button. */
export function DownloadStep({
	content,
	fileBase,
	design,
	ready,
	preview,
	privacy,
	step,
	dependencies,
	beforeDownload,
	beside,
}: DownloadStepProps) {
	const { webp, format, setPicked, download, outcome, notKept } = useExport(
		{ content, fileBase, design },
		dependencies,
		beforeDownload,
	);
	return (
		<fieldset
			aria-labelledby="step-download"
			className="m-0 flex min-w-0 flex-col gap-space-5 border-0 p-0"
		>
			<StepLabel step={step} id="step-download">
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
			{beside}
			<DownloadOutcome outcome={outcome} notKept={notKept} />
			<p className="m-0 text-center text-small text-ink-muted">{privacy}</p>
		</fieldset>
	);
}
