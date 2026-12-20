import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { defaultDesign } from "../../../domain/qr-design";
import { LinkQrThumbnail } from "../link-qr-thumbnail";

const SAVED = {
	...defaultDesign("Gabonak"),
	colours: { ...defaultDesign("").colours, qr: "#112233", frame: "#445566" },
} as const;

describe("LinkQrThumbnail", () => {
	it("is a link to the QR tab with its name, wherever the code is drawn", () => {
		render(
			<LinkQrThumbnail
				code="abc234"
				href="/laburdurak/abc234/qr"
				label="QR kodea: Nire esteka"
			/>,
		);

		expect(screen.getByRole("link", { name: "QR kodea: Nire esteka" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234/qr",
		);
	});

	it("draws the link's code in the default design, without its frame, in the browser", () => {
		const { container } = render(
			<LinkQrThumbnail
				code="abc234"
				href="/laburdurak/abc234/qr"
				label="QR kodea: Nire esteka"
				size={96}
			/>,
		);

		const svg = container.querySelector("a svg");
		expect(svg).not.toBeNull();
		expect(container.innerHTML).toContain(defaultDesign("").colours.qr);
		expect(container.innerHTML).not.toContain(defaultDesign("").colours.frame);
		expect(container.querySelector("a text")).toBeNull();
		expect(screen.getByRole("link")).toHaveClass("size-24");
	});

	it("draws the link's saved design, without its frame", () => {
		const { container } = render(
			<LinkQrThumbnail
				code="abc234"
				href="/laburdurak/abc234/qr"
				label="QR kodea: Nire esteka"
				design={SAVED}
			/>,
		);

		expect(container.innerHTML).toContain("#112233");
		expect(container.innerHTML).not.toContain(defaultDesign("").colours.qr);
		expect(container.innerHTML).not.toContain("#445566");
	});

	it("shows a still placeholder, with no drawn code, when rendered on the server", async () => {
		const { renderToString } = await import("react-dom/server");

		const html = renderToString(
			<LinkQrThumbnail
				code="abc234"
				href="/laburdurak/abc234/qr"
				label="QR kodea: Nire esteka"
			/>,
		);

		expect(html).toContain('aria-label="QR kodea: Nire esteka"');
		expect(html).toContain("<svg");
		expect(html).not.toContain(defaultDesign("").colours.qr);
		expect(html).not.toContain("animate");
	});
});
