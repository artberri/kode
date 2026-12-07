import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Dashboard, { generateMetadata } from "../page";

describe("the placeholder dashboard", () => {
	it("names the dashboard and says what it will hold", () => {
		render(<Dashboard />);
		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Arbela");
		expect(
			screen.getByText(
				"Laster, hemendik kudeatu ahal izango dituzu zure laburdurak eta estatistikak.",
			),
		).toBeInTheDocument();
	});

	it("offers to sign out", () => {
		render(<Dashboard />);
		expect(screen.getByRole("button", { name: "Amaitu saioa" })).toBeInTheDocument();
	});

	it("is titled Arbela, under the layout's KODE template", () => {
		expect(generateMetadata().title).toBe("Arbela");
	});

	it("asks not to be indexed", () => {
		expect(generateMetadata().robots).toEqual({ index: false });
	});
});
