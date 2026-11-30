"use client";

import { useMemo } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { TicketCard } from "@/shared/ui/ticket-card";

import type { ExportQrCodeDependencies } from "../../application/export-qr-code";
import { BROWSER_ADAPTERS } from "./browser-adapters";
import { ContentStep, useContent } from "./content-step";
import { DesignStep, useDesign } from "./design-step";
import { DownloadStep } from "./download-step";
import { QrPreview, usePreview } from "./qr-preview";

/** The browser's adapters by default; tests pass in-memory fakes. */
export type QrGeneratorProps = Partial<
	Pick<ExportQrCodeDependencies, "rasterizer" | "saver" | "outliner">
>;

/**
 * The QR code generator: pick what to share and fill it in, design the code, see it as it will be
 * saved and save it. What was typed in each type stays, in memory only, while switching.
 */
export function QrGenerator({
	rasterizer = BROWSER_ADAPTERS.rasterizer,
	saver = BROWSER_ADAPTERS.saver,
	outliner = BROWSER_ADAPTERS.outliner,
}: QrGeneratorProps) {
	const { content, setType, changeContent } = useContent();
	const { design, changeDesign, changed: designChanged } = useDesign();
	const dependencies = useMemo(
		() => ({ encoder: BROWSER_ADAPTERS.encoder, rasterizer, saver, outliner }),
		[rasterizer, saver, outliner],
	);
	const { result, svg, undrawable } = usePreview(
		{ content, design, designChanged },
		dependencies,
	);
	const preview = useMemo(
		() => <QrPreview type={content.type} result={result} svg={svg} />,
		[content.type, result, svg],
	);
	const side = useMemo(
		() => (
			<DownloadStep
				content={content}
				design={design}
				ready={result.status === "ready"}
				preview={preview}
				dependencies={dependencies}
			/>
		),
		[content, design, result.status, preview, dependencies],
	);

	return (
		<TicketCard label={m.generator_title()} side={side}>
			<ContentStep
				content={content}
				onTypeChange={setType}
				onChange={changeContent}
				result={result}
			/>
			<DesignStep design={design} undrawable={undrawable} onChange={changeDesign} />
		</TicketCard>
	);
}
