"use client";

import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";

import type { DesignQrCodeResult } from "../../application/design-qr-code";
import { ContentStep, useContent } from "./content-step";
import { previewLabelOf, scanSentenceOf } from "./content-types";
import { TYPE_NAMES } from "./download-step";
import { QrDesigner, type QrAdapterProps } from "./qr-designer";
import { PLACEHOLDER_LINK } from "./qr-preview";

export type QrGeneratorProps = QrAdapterProps;

/**
 * The QR code generator: pick what to share and fill it in, design the code, see it as it will be
 * saved and save it. What was typed in each type stays, in memory only, while switching.
 */
export function QrGenerator(adapters: QrGeneratorProps) {
	const { content, setType, changeContent } = useContent();
	const type = content.type;
	const previewLabel = useCallback(
		(result: DesignQrCodeResult) => previewLabelOf(type, result, PLACEHOLDER_LINK),
		[type],
	);
	const lead = useCallback(
		(result: DesignQrCodeResult) => (
			<ContentStep
				content={content}
				onTypeChange={setType}
				onChange={changeContent}
				result={result}
			/>
		),
		[content, setType, changeContent],
	);
	return (
		<QrDesigner
			{...adapters}
			label={m.generator_title()}
			source={content}
			fileBase={TYPE_NAMES[content.type]()}
			privacy={m.generator_download_privacy()}
			previewLabel={previewLabel}
			scanSentence={scanSentenceOf}
			numbered
			lead={lead}
		/>
	);
}
