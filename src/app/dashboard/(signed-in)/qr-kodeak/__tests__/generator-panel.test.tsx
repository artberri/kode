import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { GeneratorPanel } from "../generator-panel";

describe("the generator panel", () => {
	it("sends a person who needs a QR code that never changes to the free generator", () => {
		render(<GeneratorPanel />);

		expect(screen.getByText(/Inoiz aldatuko ez den QR bat behar duzu\?/u)).toBeVisible();
		expect(screen.getByRole("link", { name: "Joan QR sortzailera" })).toHaveAttribute(
			"href",
			"https://kode.eus/qr-sortzailea",
		);
	});
});
