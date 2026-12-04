import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { TextField } from "../text-field";

const LABEL = "Markoaren testua";

function Harness({ maxLength }: { readonly maxLength?: number }) {
	const [value, setValue] = useState("Kaixo");
	return (
		<TextField
			id="text"
			label={LABEL}
			value={value}
			onChange={setValue}
			placeholder="Eskaneatu"
			{...(maxLength === undefined ? {} : { maxLength })}
		/>
	);
}

describe("TextField", () => {
	it("is a text field named by its visible label, with an example placeholder", () => {
		render(<Harness />);

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toHaveValue("Kaixo");
		expect(field).toHaveAttribute("placeholder", "Eskaneatu");
	});

	it("passes the typed text to onChange", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn<(value: string) => void>();
		render(<TextField id="text" label={LABEL} value="" onChange={onChange} />);

		await user.type(screen.getByRole("textbox", { name: LABEL }), "M");

		expect(onChange).toHaveBeenCalledExactlyOnceWith("M");
	});

	it("posts its value under its name, when it has one", () => {
		render(
			<form aria-label="Inprimakia">
				<TextField
					id="email"
					name="email"
					label={LABEL}
					value="ane@kode.eus"
					onChange={vi.fn<(value: string) => void>()}
				/>
			</form>,
		);

		expect(screen.getByRole("form", { name: "Inprimakia" })).toHaveFormValues({
			email: "ane@kode.eus",
		});
	});

	it("counts the characters against maxLength", () => {
		render(<Harness maxLength={16} />);

		expect(screen.getByText("5/16")).toBeVisible();
	});

	it("stops at maxLength", async () => {
		const user = userEvent.setup();
		render(<Harness maxLength={8} />);

		await user.type(screen.getByRole("textbox", { name: LABEL }), " mundua");

		expect(screen.getByRole("textbox", { name: LABEL })).toHaveValue("Kaixo mu");
		expect(screen.getByText("8/8")).toBeVisible();
	});

	it("has no counter without maxLength", () => {
		render(<Harness />);

		expect(screen.queryByText(/\/\d+$/u)).not.toBeInTheDocument();
	});

	it("describes the field with its hint", () => {
		render(
			<TextField
				id="text"
				label={LABEL}
				value=""
				onChange={vi.fn<(value: string) => void>()}
				hint="Markoaren behealdean agertzen da."
			/>,
		);

		expect(screen.getByRole("textbox", { name: LABEL })).toHaveAccessibleDescription(
			"Markoaren behealdean agertzen da.",
		);
	});

	it("can be disabled, keeping its text, with a hint that says why", () => {
		render(
			<TextField
				id="text"
				label={LABEL}
				value="Eskaneatu"
				onChange={vi.fn<(value: string) => void>()}
				disabled
				hint="Markorik gabe, ez dago testurik."
			/>,
		);

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toBeDisabled();
		expect(field).toHaveValue("Eskaneatu");
		expect(field).toHaveAccessibleDescription("Markorik gabe, ez dago testurik.");
	});

	it('marks an optional field with " (aukerakoa)", and a required one with nothing', () => {
		render(
			<>
				<TextField
					id="to"
					label="Norentzat"
					value=""
					onChange={vi.fn<(value: string) => void>()}
				/>
				<TextField
					id="subject"
					label="Gaia"
					optional
					value=""
					onChange={vi.fn<(value: string) => void>()}
				/>
			</>,
		);

		expect(screen.getByRole("textbox", { name: "Norentzat" })).toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: "Gaia (aukerakoa)" })).toBeInTheDocument();
	});

	it("sets the input type, keyboard and autofill for what it holds", () => {
		render(
			<TextField
				id="to"
				label="Norentzat"
				value=""
				onChange={vi.fn<(value: string) => void>()}
				type="email"
				inputMode="email"
				autoComplete="email"
			/>,
		);

		const field = screen.getByRole("textbox", { name: "Norentzat" });
		expect(field).toHaveAttribute("type", "email");
		expect(field).toHaveAttribute("inputmode", "email");
		expect(field).toHaveAttribute("autocomplete", "email");
	});

	it("shows a prefix before the input, as decoration only", () => {
		render(
			<TextField
				id="handle"
				label="Erabiltzailea"
				value="kode.eus"
				onChange={vi.fn<(value: string) => void>()}
				prefix="instagram.com/"
			/>,
		);

		expect(screen.getByText("instagram.com/")).toHaveAttribute("aria-hidden", "true");
		expect(screen.getByRole("textbox", { name: "Erabiltzailea" })).toHaveValue("kode.eus");
	});

	it("announces an error, marks the field invalid, and shows it in place of the hint", () => {
		render(
			<TextField
				id="to"
				label="Norentzat"
				value="kaixo"
				onChange={vi.fn<(value: string) => void>()}
				hint="Adibidez: izena@domeinua.eus"
				success="Ondo"
				error="Helbidea ez da zuzena."
			/>,
		);

		const field = screen.getByRole("textbox", { name: "Norentzat" });
		expect(field).toBeInvalid();
		expect(field).toHaveAccessibleDescription("Helbidea ez da zuzena.");
		expect(screen.getByRole("alert")).toHaveTextContent("Helbidea ez da zuzena.");
		expect(screen.queryByText("Ondo")).not.toBeInTheDocument();
		expect(screen.queryByText("Adibidez: izena@domeinua.eus")).not.toBeInTheDocument();
	});

	it("confirms with a success message in place of the hint, without an alert", () => {
		render(
			<TextField
				id="to"
				label="Norentzat"
				value="kaixo@kode.eus"
				onChange={vi.fn<(value: string) => void>()}
				hint="Adibidez: izena@domeinua.eus"
				success="Mezua kaixo@kode.eus helbidera"
			/>,
		);

		const field = screen.getByRole("textbox", { name: "Norentzat" });
		expect(field).toBeValid();
		expect(field).toHaveAccessibleDescription("Mezua kaixo@kode.eus helbidera");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		expect(screen.queryByText("Adibidez: izena@domeinua.eus")).not.toBeInTheDocument();
	});

	it("tells when the field is left", async () => {
		const user = userEvent.setup();
		const onBlur = vi.fn<() => void>();
		render(
			<TextField
				id="to"
				label="Norentzat"
				value=""
				onChange={vi.fn<(value: string) => void>()}
				onBlur={onBlur}
			/>,
		);

		await user.click(screen.getByRole("textbox", { name: "Norentzat" }));
		await user.tab();

		expect(onBlur).toHaveBeenCalledOnce();
	});
});
