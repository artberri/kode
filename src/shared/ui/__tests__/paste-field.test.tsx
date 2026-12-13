import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

	it("drops the https:// people paste or type, which its chip already shows", async () => {
		const user = userEvent.setup();
		renderInForm();
		const field = screen.getByRole("textbox", { name: "Esteka luzea" });

		await user.click(field);
		await user.paste("https://github.com/artberri/kode");
		expect(field).toHaveValue("github.com/artberri/kode");
		expect(screen.getByText("https://")).toBeVisible();

		await user.clear(field);
		await user.type(field, "HTTPS://kode.eus");
		expect(field).toHaveValue("kode.eus");
	});

	it("keeps another scheme as it is, and hides the chip so it doesn't contradict it", async () => {
		const user = userEvent.setup();
		renderInForm();
		const field = screen.getByRole("textbox", { name: "Esteka luzea" });

		await user.click(field);
		await user.paste("http://example.com");
		expect(field).toHaveValue("http://example.com");
		expect(screen.queryByText("https://")).not.toBeInTheDocument();
	});

	it("starts with what was typed before, without its https://", () => {
		renderInForm({
			defaultValue: "https://ez da helbide bat",
			error: "Helbide hori ez da baliozkoa.",
		});

		expect(screen.getByRole("textbox", { name: "Esteka luzea" })).toHaveValue(
			"ez da helbide bat",
		);
		expect(screen.getByText("https://")).toBeVisible();
	});
});
