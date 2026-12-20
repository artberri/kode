import { useEffect, useMemo, useState } from "react";

import { type DesignQrCodeResult, designQrCode } from "../../application/design-qr-code";
import type { FrameTextOutliner, FrameTextOutlines } from "../../application/frame-text-outliner";
import type { QrMatrixEncoder } from "../../application/qr-matrix-encoder";
import { encodeSource } from "../../domain/encode-content";
import type { EncodedContent, FixedPayload, QrContent } from "../../domain/qr-content";
import type { QrDesign } from "../../domain/qr-design";
import type { OutlineFrameText } from "../../domain/qr-frames";
import { ScanSummary } from "./scan-summary";

/** What the preview shows until the content is valid. */
export const PLACEHOLDER_LINK = "https://kode.eus/";
const PLACEHOLDER: QrContent = { type: "link", link: PLACEHOLDER_LINK };

const NONE: readonly string[] = [];

/**
 * The frame font as outlines, loaded once someone starts using the generator, so a visit that
 * only reads the page doesn't download it. `undefined` until then, or if it fails to load.
 */
function useFrameTextOutlines(
	outliner: FrameTextOutliner,
	wanted: boolean,
): FrameTextOutlines | undefined {
	const [outlines, setOutlines] = useState<FrameTextOutlines>();
	useEffect(() => {
		let current = true;
		const load = async (): Promise<void> => {
			try {
				const loaded = await outliner.load();
				if (current) {
					setOutlines(loaded);
				}
			} catch {
				// The preview keeps its <text> label, and a download tries the font again.
			}
		};
		if (wanted && outlines === undefined) {
			void load();
		}
		return () => {
			current = false;
		};
	}, [outliner, wanted, outlines]);
	return outlines;
}

/** The code to show: the content's, or the placeholder's in the same design until it is valid. */
function previewSvg(
	result: DesignQrCodeResult,
	design: QrDesign,
	encoder: QrMatrixEncoder,
	outlineFrameText: OutlineFrameText | undefined,
): string {
	if (result.status === "ready") {
		return result.svg;
	}
	const placeholder = designQrCode(
		{ content: PLACEHOLDER, design },
		{ encoder, outlineFrameText },
	);
	return placeholder.status === "ready" ? placeholder.svg : "";
}

export interface Preview {
	readonly result: DesignQrCodeResult;
	readonly svg: string;
	/** The characters of the frame text the preview and the files leave out. */
	readonly undrawable: readonly string[];
}

/**
 * The code for the content and design as it will be saved: once the frame font has loaded, the
 * frame text is drawn with the same outlines as the files.
 */
export function usePreview(
	{
		content,
		design,
		designChanged,
	}: {
		readonly content: QrContent | FixedPayload;
		readonly design: QrDesign;
		/** Whether the design has changed since the page opened. */
		readonly designChanged: boolean;
	},
	{
		encoder,
		outliner,
	}: { readonly encoder: QrMatrixEncoder; readonly outliner: FrameTextOutliner },
): Preview {
	const started = useMemo(() => encodeSource(content).status !== "empty", [content]);
	const outlines = useFrameTextOutlines(outliner, started || designChanged);
	const outlineFrameText = outlines?.outline;
	const result = useMemo(
		() => designQrCode({ content, design }, { encoder, outlineFrameText }),
		[content, design, encoder, outlineFrameText],
	);
	const svg = useMemo(
		() => previewSvg(result, design, encoder, outlineFrameText),
		[result, design, encoder, outlineFrameText],
	);
	const undrawable = useMemo(
		() =>
			outlines === undefined || design.frame === "none"
				? NONE
				: outlines.missing(design.frameText),
		[outlines, design.frame, design.frameText],
	);
	return { result, svg, undrawable };
}

/**
 * The code as an image with the name its caller gives, then what scanning it does (when the caller
 * says) and how dense it is. A result that is neither ready nor empty dims the code, so it never
 * looks finished; the density and the scan line show only for a ready one.
 */
export function QrPreview({
	label,
	result,
	svg,
	scanSentence,
}: Pick<Preview, "result" | "svg"> & {
	readonly label: string;
	readonly scanSentence?: ((encoded: EncodedContent) => string) | undefined;
}) {
	// Nothing typed yet: the placeholder is a sample of the design, not a waiting state.
	const dimmed = result.status !== "ready" && result.status !== "empty";
	const markup = useMemo(() => ({ __html: svg }), [svg]);
	return (
		<>
			<div
				// Inline SVG rather than an <img>, so the frame text uses the page's Unbounded font until
				// the outlines have loaded.
				// oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an <img> can't use the page's fonts
				role="img"
				aria-label={label}
				className={`w-[250px] max-w-full self-center [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${dimmed ? "opacity-20" : ""}`}
				dangerouslySetInnerHTML={markup}
			/>
			<ScanSummary result={result} scanSentence={scanSentence} />
		</>
	);
}
