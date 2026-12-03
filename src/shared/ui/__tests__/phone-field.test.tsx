import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { type Country, PhoneField, type PhoneFieldProps } from "../phone-field";

const LABEL = "Telefono-zenbakia";
const COUNTRY = "Herrialdea eta aurrezenbakia";
const COUNTRIES: readonly Country[] = [
	{ code: "ES", name: "Espainia", dial: "+34" },
	{ code: "FR", name: "Frantzia", dial: "+33" },
];

function renderField(props: Partial<PhoneFieldProps> = {}) {
	const onChange = vi.fn<(value: string) => void>();
	const onCountryChange = vi.fn<(code: string) => void>();
	const onBlur = vi.fn<() => void>();
	render(
		<PhoneField
			id="phone"
			label={LABEL}
			value=""
			onChange={onChange}
			onBlur={onBlur}
			countries={COUNTRIES}
			country="ES"
			onCountryChange={onCountryChange}
			{...props}
		/>,
	);
	return { onChange, onCountryChange, onBlur };
}

describe("PhoneField", () => {
	it("is a phone field named by its visible label", () => {
		renderField();

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toHaveAttribute("type", "tel");
		expect(field).toHaveAttribute("inputmode", "tel");
		expect(field).toHaveAttribute("autocomplete", "tel-national");
		expect(field).toHaveAttribute("placeholder", "600 112 233");
	});

	it("shows the country on the chip, hidden from assistive tech, and lists every country", () => {
		renderField();

		expect(screen.getByText("ES +34")).toHaveAttribute("aria-hidden", "true");
		const select = screen.getByRole("combobox", { name: COUNTRY });
		expect(select).toHaveValue("ES");
		expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
			"Espainia (+34)",
			"Frantzia (+33)",
		]);
	});

	it("reports the country people pick", async () => {
		const user = userEvent.setup();
		const { onCountryChange } = renderField();

		await user.selectOptions(screen.getByRole("combobox", { name: COUNTRY }), "FR");

		expect(onCountryChange).toHaveBeenCalledWith("FR");
	});

	it("reports what people type and when they leave the field", async () => {
		const user = userEvent.setup();
		const { onChange, onBlur } = renderField();

		await user.type(screen.getByRole("textbox", { name: LABEL }), "6");
		await user.tab();

		expect(onChange).toHaveBeenCalledWith("6");
		expect(onBlur).toHaveBeenCalledOnce();
	});

	it("announces an error, links it to the field and marks the field invalid", () => {
		renderField({ hint: "Aldatu herrialdea.", error: "Zenbaki hori ez da baliozkoa." });

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(screen.getByRole("alert")).toHaveTextContent("Zenbaki hori ez da baliozkoa.");
		expect(field).toHaveAccessibleDescription("Zenbaki hori ez da baliozkoa.");
		expect(field).toBeInvalid();
		expect(screen.queryByText("Aldatu herrialdea.")).not.toBeInTheDocument();
	});

	it("describes the field with a success message over a hint", () => {
		renderField({ hint: "Aldatu herrialdea.", success: "Ondo dago." });

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toHaveAccessibleDescription("Ondo dago.");
		expect(field).toBeValid();
	});
});
