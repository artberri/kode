/** Renders the designer on in-memory fakes, with a fixed payload. */
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { QrDesign } from "../../../domain/qr-design";
import { BoxFrameTextOutliner } from "../../__testing__/box-frame-text-outliner";
import { FakeImageRasterizer } from "../../__testing__/fake-image-rasterizer";
import { InMemoryFileSaver } from "../../__testing__/in-memory-file-saver";
import { QrDesigner } from "../qr-designer";

export const PREVIEW_NAME = "Zure estekaren QR kodea";
const SOURCE = { type: "payload", payload: "HTTPS://KODE.EUS/Q/ABC" } as const;
const previewLabel = (): string => PREVIEW_NAME;

export const PRIVACY = "Ez dugu ezer gordetzen.";

interface SetupOptions {
	readonly numbered?: boolean;
	readonly openingDesign?: QrDesign;
	readonly onDesignChange?: (design: QrDesign) => void;
}

export function setupDesigner({ numbered, openingDesign, onDesignChange }: SetupOptions = {}) {
	const user = userEvent.setup();
	const saver = new InMemoryFileSaver();
	const { unmount } = render(
		<QrDesigner
			label="Zure QR kodea"
			source={SOURCE}
			fileBase="nire-esteka"
			privacy={PRIVACY}
			previewLabel={previewLabel}
			numbered={numbered}
			openingDesign={openingDesign}
			onDesignChange={onDesignChange}
			rasterizer={new FakeImageRasterizer({ webp: true })}
			saver={saver}
			outliner={new BoxFrameTextOutliner()}
		/>,
	);
	return { user, saver, unmount };
}
