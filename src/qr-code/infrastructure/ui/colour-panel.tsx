import { useCallback, useMemo } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { ColorField } from "@/shared/ui/color-field";
import { Notice } from "@/shared/ui/notice";
import { SwatchPicker } from "@/shared/ui/swatch-picker";

import { isHexColor } from "../../domain/colour";
import { type Contrast, contrastOf } from "../../domain/contrast";
import {
	PALETTE_PRESETS,
	type PalettePresetId,
	presetMatching,
} from "../../domain/palette-presets";
import type { QrColours } from "../../domain/qr-design";
import { type PanelProps, usePick } from "./design-panels";

/** Each preset's colour name, as people see it. */
const PRESET_NAMES: Record<PalettePresetId, () => string> = {
	violet: m.generator_design_palette_violet,
	lilac: m.generator_design_palette_lilac,
	mint: m.generator_design_palette_mint,
	peach: m.generator_design_palette_peach,
	butter: m.generator_design_palette_butter,
	night: m.generator_design_palette_night,
};

/** Each preset shows as its frame colour; called when rendering, so the names follow the language. */
function swatches() {
	return PALETTE_PRESETS.map((preset) => ({
		value: preset.id,
		label: PRESET_NAMES[preset.id](),
		color: preset.colours.frame,
	}));
}

const FIELDS: readonly {
	readonly part: keyof QrColours;
	readonly label: () => string;
	/** Only drawn on a frame. */
	readonly needsFrame: boolean;
}[] = [
	{ part: "qr", label: m.generator_design_colour_qr, needsFrame: false },
	{ part: "background", label: m.generator_design_colour_background, needsFrame: false },
	{ part: "frame", label: m.generator_design_colour_frame, needsFrame: true },
	{ part: "frameText", label: m.generator_design_colour_frame_text, needsFrame: true },
];

const WARNINGS: Record<Exclude<Contrast, "ok">, () => string> = {
	low: m.generator_design_contrast_low,
	inverted: m.generator_design_contrast_inverted,
};

function ColourInput({
	part,
	label,
	colours,
	onChange,
	disabled,
}: {
	readonly part: keyof QrColours;
	readonly label: string;
	readonly colours: QrColours;
	readonly onChange: (colours: QrColours) => void;
	readonly disabled: boolean;
}) {
	const change = useCallback(
		(value: string) => {
			if (isHexColor(value)) {
				onChange({ ...colours, [part]: value });
			}
		},
		[colours, part, onChange],
	);
	return (
		<ColorField
			id={`colour-${part}`}
			label={label}
			value={colours[part]}
			onChange={change}
			disabled={disabled}
		/>
	);
}

/** Says when the code may not scan. Its live region is always on the page, so screen readers announce it. */
function ContrastWarning({ colours }: { readonly colours: QrColours }) {
	const contrast = contrastOf(colours.qr, colours.background);
	return (
		<div
			// oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> may only hold phrasing content, and the Notice is a <p>
			role="status"
			// Rendered even when empty, as display: none would drop it from the accessibility tree.
			className="empty:-mt-space-6"
		>
			{contrast !== "ok" && <Notice live={false}>{WARNINGS[contrast]()}</Notice>}
		</div>
	);
}

/** "Koloreak": a palette preset, any of the four colours, and a warning when the code is hard to scan. */
export function ColourPanel({ design, onChange }: PanelProps) {
	const { colours } = design;
	const setColours = usePick(onChange, "colours");
	const pickPreset = useCallback(
		(id: PalettePresetId) => {
			const preset = PALETTE_PRESETS.find((candidate) => candidate.id === id);
			if (preset !== undefined) {
				setColours(preset.colours);
			}
		},
		[setColours],
	);
	const hasFrame = design.frame !== "none";
	const items = useMemo(() => swatches(), []);
	return (
		<div className="flex flex-col gap-space-6">
			<SwatchPicker
				name="palette"
				legend={m.generator_design_palette_legend()}
				showLegend
				items={items}
				value={presetMatching(colours)}
				onChange={pickPreset}
			/>
			<div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-space-3">
				{FIELDS.map((field) => (
					<ColourInput
						key={field.part}
						part={field.part}
						label={field.label()}
						colours={colours}
						onChange={setColours}
						disabled={field.needsFrame && !hasFrame}
					/>
				))}
			</div>
			{!hasFrame && (
				<p className="m-0 -mt-space-3 text-small text-ink-muted">
					{m.generator_design_colours_no_frame()}
				</p>
			)}
			<ContrastWarning colours={colours} />
		</div>
	);
}
