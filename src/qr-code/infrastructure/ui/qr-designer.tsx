"use client";

import { type ReactNode, useMemo } from "react";

import { TicketCard } from "@/shared/ui/ticket-card";

import type { DesignQrCodeResult } from "../../application/design-qr-code";
import type { ExportQrCodeDependencies } from "../../application/export-qr-code";
import type { EncodedContent, FixedPayload, QrContent } from "../../domain/qr-content";
import type { QrDesign } from "../../domain/qr-design";
import { BROWSER_ADAPTERS } from "./browser-adapters";
import { DesignStep, useDesign } from "./design-step";
import { type BeforeDownload, DownloadStep } from "./download-step";
import { QrPreview, usePreview } from "./qr-preview";

/** The browser's adapters by default; tests pass in-memory fakes. */
export type QrAdapterProps = Partial<
	Pick<ExportQrCodeDependencies, "rasterizer" | "saver" | "outliner">
>;

export interface QrDesignerProps extends QrAdapterProps {
	/** The card region's accessible name. */
	readonly label: string;
	/** What the code holds: typed content, or a ready payload drawn as it is. */
	readonly source: QrContent | FixedPayload;
	/** Names the files: `kode-<fileBase>.<format>`. */
	readonly fileBase: string;
	/** The design it opens on; the default design while undefined. */
	readonly openingDesign?: QrDesign | undefined;
	/** Told each design, once it is changed. */
	readonly onDesignChange?: ((design: QrDesign) => void) | undefined;
	/** The line under the download button. */
	readonly privacy: ReactNode;
	/** The preview's accessible name, from what the preview shows. */
	readonly previewLabel: (result: DesignQrCodeResult) => string;
	/** What scanning does, shown under the preview; without it, only the density shows. */
	readonly scanSentence?: ((encoded: EncodedContent) => string) | undefined;
	/** Keep the download button off even though the code is ready: a blocked link's code. */
	readonly downloadDisabled?: boolean | undefined;
	/** Number its sections: 2 for the design and 3 for the download. */
	readonly numbered?: boolean | undefined;
	/** Keeps the design before each download, when the code's design is saved. */
	readonly beforeDownload?: BeforeDownload | undefined;
	/** Under the download button. */
	readonly beside?: ReactNode;
	/** Above the design in the card's main half, given the code's state: the generator's content. */
	readonly lead?: ((result: DesignQrCodeResult) => ReactNode) | undefined;
}

/** The design state, the adapters as dependencies, and the code drawn from them. */
function useDesignedCode(
	{
		source,
		openingDesign,
		onDesignChange,
	}: Pick<QrDesignerProps, "source" | "openingDesign" | "onDesignChange">,
	{
		rasterizer = BROWSER_ADAPTERS.rasterizer,
		saver = BROWSER_ADAPTERS.saver,
		outliner = BROWSER_ADAPTERS.outliner,
	}: QrAdapterProps,
) {
	const { design, changeDesign, changed } = useDesign(openingDesign, onDesignChange);
	const dependencies = useMemo(
		() => ({ encoder: BROWSER_ADAPTERS.encoder, rasterizer, saver, outliner }),
		[rasterizer, saver, outliner],
	);
	const preview = usePreview({ content: source, design, designChanged: changed }, dependencies);
	return { design, changeDesign, dependencies, ...preview };
}

/** The preview, rebuilt only when what it shows changes. */
function usePreviewElement(
	{ previewLabel, scanSentence }: Pick<QrDesignerProps, "previewLabel" | "scanSentence">,
	{ result, svg }: Pick<ReturnType<typeof useDesignedCode>, "result" | "svg">,
) {
	const name = previewLabel(result);
	return useMemo(
		() => <QrPreview label={name} result={result} svg={svg} scanSentence={scanSentence} />,
		[name, result, svg, scanSentence],
	);
}

/** The download step with its preview, rebuilt only when something it shows changes. */
function useDownloadSide(
	{
		source,
		fileBase,
		privacy,
		previewLabel,
		scanSentence,
		numbered = false,
		downloadDisabled = false,
		beforeDownload,
		beside,
	}: Omit<QrDesignerProps, "label">,
	{
		design,
		result,
		svg,
		dependencies,
	}: Pick<ReturnType<typeof useDesignedCode>, "design" | "result" | "svg" | "dependencies">,
) {
	const preview = usePreviewElement({ previewLabel, scanSentence }, { result, svg });
	const ready = result.status === "ready" && !downloadDisabled;
	return useMemo(
		() => (
			<DownloadStep
				content={source}
				fileBase={fileBase}
				design={design}
				ready={ready}
				preview={preview}
				privacy={privacy}
				step={numbered ? 3 : undefined}
				dependencies={dependencies}
				beforeDownload={beforeDownload}
				beside={beside}
			/>
		),
		[
			source,
			fileBase,
			design,
			ready,
			preview,
			privacy,
			numbered,
			dependencies,
			beforeDownload,
			beside,
		],
	);
}

/**
 * The design options, the preview and the download for one code, in the generator's ticket card.
 * It has no content step: its caller says what the code holds.
 */
export function QrDesigner({
	label,
	source,
	fileBase,
	openingDesign,
	onDesignChange,
	privacy,
	previewLabel,
	scanSentence,
	numbered = false,
	downloadDisabled = false,
	beforeDownload,
	beside,
	lead,
	...adapters
}: QrDesignerProps) {
	const { design, changeDesign, dependencies, result, svg, undrawable } = useDesignedCode(
		{ source, openingDesign, onDesignChange },
		adapters,
	);
	const side = useDownloadSide(
		{
			source,
			fileBase,
			privacy,
			previewLabel,
			scanSentence,
			numbered,
			downloadDisabled,
			beforeDownload,
			beside,
		},
		{ design, result, svg, dependencies },
	);
	const step = numbered ? 2 : undefined;
	return (
		<TicketCard label={label} side={side}>
			{lead?.(result)}
			<DesignStep
				design={design}
				undrawable={undrawable}
				onChange={changeDesign}
				step={step}
			/>
		</TicketCard>
	);
}
