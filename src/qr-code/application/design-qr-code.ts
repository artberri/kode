import { type Contrast, contrastOf } from "../domain/contrast";
import { encodeSource, encodingModeOf } from "../domain/encode-content";
import type { ContentProblem, EncodedContent, FixedPayload, QrContent } from "../domain/qr-content";
import type { QrDesign } from "../domain/qr-design";
import type { OutlineFrameText } from "../domain/qr-frames";
import { renderQrSvg } from "../domain/render-qr-svg";
import type { QrMatrixEncoder } from "./qr-matrix-encoder";

export interface DesignQrCodeInput {
	/** What people filled in, as they typed it, or a payload that is drawn as it is. */
	readonly content: QrContent | FixedPayload;
	readonly design: QrDesign;
}

export interface DesignQrCodeDependencies {
	readonly encoder: QrMatrixEncoder;
	/** Draws the frame text as outlines, once the frame font has loaded, as the saved files do. */
	readonly outlineFrameText?: OutlineFrameText | undefined;
}

export type DesignQrCodeResult =
	| { readonly status: "empty" }
	| { readonly status: "invalid"; readonly problems: readonly ContentProblem[] }
	| {
			readonly status: "ready";
			/** The text the code holds, with what the UI needs to describe it. */
			readonly encoded: EncodedContent;
			readonly svg: string;
			readonly contrast: Contrast;
			/** The code's size, in modules a side. */
			readonly modules: number;
	  };

/** Turns typed content and a design into the QR code to preview, or says why it can't. */
export function designQrCode(
	{ content, design }: DesignQrCodeInput,
	{ encoder, outlineFrameText }: DesignQrCodeDependencies,
): DesignQrCodeResult {
	const encoding = encodeSource(content);
	if (encoding.status !== "valid") {
		return encoding;
	}
	const { encoded } = encoding;
	const matrix = encoder.encode(encoded.payload, encodingModeOf(content));
	return {
		status: "ready",
		encoded,
		svg: renderQrSvg(matrix, design, { outlineFrameText }),
		contrast: contrastOf(design.colours.qr, design.colours.background),
		modules: matrix.length,
	};
}
