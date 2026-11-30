import { useCallback, useMemo } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { OptionTiles } from "@/shared/ui/option-tiles";
import { TextField } from "@/shared/ui/text-field";

import { MAX_FRAME_TEXT_LENGTH, type QrDesign } from "../../domain/qr-design";
import { CENTRE_TILES, CORNER_TILES, DOT_TILES, FRAME_TILES, labelled } from "./design-tiles";

/** Sets one part of the design. */
export type DesignChange = <Key extends keyof QrDesign>(key: Key, value: QrDesign[Key]) => void;

export interface PanelProps {
	readonly design: QrDesign;
	/** The characters of the frame text that won't be drawn, because the frame font lacks them. */
	readonly undrawable: readonly string[];
	readonly onChange: DesignChange;
}

/** A stable handler that sets one part of the design. */
export function usePick<Key extends keyof QrDesign>(
	onChange: DesignChange,
	key: Key,
): (value: QrDesign[Key]) => void {
	return useCallback(
		(value: QrDesign[Key]) => {
			onChange(key, value);
		},
		[onChange, key],
	);
}

function frameTextHint(hasFrame: boolean, undrawable: readonly string[]): string {
	if (!hasFrame) {
		return m.generator_design_frame_text_no_frame();
	}
	return undrawable.length === 0
		? m.generator_design_frame_text_limit({ max: MAX_FRAME_TEXT_LENGTH })
		: m.generator_design_frame_text_limit_undrawable({
				max: MAX_FRAME_TEXT_LENGTH,
				characters: undrawable.join(" "),
			});
}

/** "Markoa": the frame, and the text on it, which needs a frame. */
export function FramePanel({ design, undrawable, onChange }: PanelProps) {
	const pickFrame = usePick(onChange, "frame");
	const changeText = usePick(onChange, "frameText");
	// Disabled rather than hidden without a frame, so the page doesn't jump.
	const hasFrame = design.frame !== "none";
	const frames = useMemo(() => labelled(FRAME_TILES), []);
	return (
		<div className="flex flex-col gap-space-6">
			<OptionTiles
				name="frame"
				legend={m.generator_design_frame_legend()}
				items={frames}
				value={design.frame}
				onChange={pickFrame}
			/>
			<TextField
				id="frame-text"
				label={m.generator_design_frame_text_label()}
				value={design.frameText}
				onChange={changeText}
				placeholder={m.generator_design_frame_text_placeholder()}
				maxLength={MAX_FRAME_TEXT_LENGTH}
				disabled={!hasFrame}
				hint={frameTextHint(hasFrame, undrawable)}
				className="max-w-[420px]"
			/>
		</div>
	);
}

/** "Forma": the dots, and the ring and centre of the three corner patterns. */
export function ShapePanel({ design, onChange }: PanelProps) {
	const pickDots = usePick(onChange, "dots");
	const pickCorner = usePick(onChange, "corner");
	const pickCentre = usePick(onChange, "centre");
	const tiles = useMemo(
		() => ({
			dots: labelled(DOT_TILES),
			corners: labelled(CORNER_TILES),
			centres: labelled(CENTRE_TILES),
		}),
		[],
	);
	return (
		<div className="flex flex-col gap-space-6">
			<OptionTiles
				name="dots"
				legend={m.generator_design_dots_legend()}
				showLegend
				items={tiles.dots}
				value={design.dots}
				onChange={pickDots}
			/>
			<div className="flex flex-wrap gap-x-space-7 gap-y-space-6">
				<OptionTiles
					name="corners"
					legend={m.generator_design_corners_legend()}
					showLegend
					size="sm"
					items={tiles.corners}
					value={design.corner}
					onChange={pickCorner}
				/>
				<OptionTiles
					name="centres"
					legend={m.generator_design_centres_legend()}
					showLegend
					size="sm"
					items={tiles.centres}
					value={design.centre}
					onChange={pickCentre}
				/>
			</div>
		</div>
	);
}
