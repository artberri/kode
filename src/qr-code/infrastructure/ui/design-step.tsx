import { type ComponentType, useCallback, useMemo, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { StepLabel } from "@/shared/ui/step-label";
import { TabPanel, Tabs } from "@/shared/ui/tabs";

import { defaultDesign, type QrDesign } from "../../domain/qr-design";
import { ColourPanel } from "./colour-panel";
import { type DesignChange, FramePanel, type PanelProps, ShapePanel } from "./design-panels";

type DesignTab = "frame" | "shape" | "colours";

const DESIGN_TABS = [
	{ id: "frame", label: m.generator_design_tab_frame },
	{ id: "shape", label: m.generator_design_tab_shape },
	{ id: "colours", label: m.generator_design_tab_colours },
] as const;

const PANELS: Record<DesignTab, ComponentType<PanelProps>> = {
	frame: FramePanel,
	shape: ShapePanel,
	colours: ColourPanel,
};

/**
 * The design, starting from the default with its frame text in the page's language, a stable
 * handler that sets one part of it, and whether it has changed since the page opened.
 */
export function useDesign(
	/** The design to open on, instead of the default. */
	openingDesign?: QrDesign,
	/** Told each new design, once it is set. */
	onChange?: (design: QrDesign) => void,
) {
	const [opening] = useState(
		() => openingDesign ?? defaultDesign(m.generator_design_frame_text_default()),
	);
	const [design, setDesign] = useState<QrDesign>(opening);
	const changeDesign = useCallback<DesignChange>(
		(key, value) => {
			const next = { ...design, [key]: value };
			setDesign(next);
			onChange?.(next);
		},
		[design, onChange],
	);
	return { design, changeDesign, changed: design !== opening };
}

/** "Diseinua": the frame, shape and colour tabs, numbered 2 when `step` says so. */
export function DesignStep({
	design,
	undrawable,
	onChange,
	step,
}: {
	/** The step's number, or none when the design isn't part of a numbered flow. */
	readonly step?: number | undefined;
	readonly design: QrDesign;
	/** The characters of the frame text that won't be drawn. */
	readonly undrawable: readonly string[];
	readonly onChange: DesignChange;
}) {
	const [tab, setTab] = useState<DesignTab>("frame");
	const tabs = useMemo(() => DESIGN_TABS.map(({ id, label }) => ({ id, label: label() })), []);
	return (
		<fieldset
			aria-labelledby="step-design"
			className="m-0 flex min-w-0 flex-col gap-space-4 border-0 p-0"
		>
			<StepLabel step={step} id="step-design">
				{m.generator_design_step()}
			</StepLabel>
			<Tabs
				items={tabs}
				value={tab}
				onChange={setTab}
				label={m.generator_design_step()}
				idPrefix="design"
			/>
			{DESIGN_TABS.map(({ id }) => {
				const Panel = PANELS[id];
				return (
					<TabPanel
						key={id}
						id={id}
						idPrefix="design"
						selected={tab === id}
						className="pt-space-2"
					>
						<Panel design={design} undrawable={undrawable} onChange={onChange} />
					</TabPanel>
				);
			})}
		</fieldset>
	);
}
