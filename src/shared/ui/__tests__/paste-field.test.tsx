import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PasteField } from "../paste-field";

function renderInForm(props: Partial<Parameters<typeof PasteField>[0]> = {}) {
	return render(
		<form aria-label="Laburtu" action={vi.fn<() => void>()}>
			<PasteField
				id="destination"
				name="destination"
				label="Esteka luzea"
				placeholder="Itsatsi esteka luzea hemen"
				submitLabel="Laburtu"
				{...props}
			/>
		</form>,
	);
}

describe("PasteField", () => {
	it("is a link field named by its label, with its submit button", () => {
		renderInForm();

		const field = screen.getByRole("textbox", { name: "Esteka luzea" });
		expect(field).toHaveAttribute("name", "destination");
		expect(field).toHaveAttribute("inputmode", "url");
		expect(field).toHaveAttribute("placeholder", "Itsatsi esteka luzea hemen");
		expect(screen.getByRole("button", { name: "Laburtu" })).toHaveAttribute("type", "submit");
	});

	it("keeps its label for screen readers when the page's heading says what it is for", () => {
		renderInForm({ labelHidden: true });

		expect(screen.getByText("Esteka luzea")).toHaveClass("sr-only");
		expect(screen.getByRole("textbox", { name: "Esteka luzea" })).toBeInTheDocument();
	});

	it("starts with what was typed before, and says what is wrong with it", () => {
		renderInForm({ defaultValue: "ez da helbide bat", error: "Helbide hori ez da baliozkoa." });

		const field = screen.getByRole("textbox", { name: "Esteka luzea" });
		expect(field).toHaveValue("ez da helbide bat");
		expect(field).toHaveAttribute("aria-invalid", "true");
		expect(field).toHaveAccessibleDescription("Helbide hori ez da baliozkoa.");
		expect(screen.getByRole("alert")).toHaveTextContent("Helbide hori ez da baliozkoa.");
	});
});
