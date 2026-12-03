import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { PasswordField } from "../password-field";

const LABEL = "Pasahitza";

function Harness({ onBlur }: { readonly onBlur?: () => void }) {
	const [value, setValue] = useState("");
	return (
		<PasswordField
			id="password"
			label={LABEL}
			value={value}
			onChange={setValue}
			hint="Pasahitza ez da zure gailutik ateratzen."
			{...(onBlur === undefined ? {} : { onBlur })}
		/>
	);
}

describe("PasswordField", () => {
	it("hides the password by default, and passes what is typed to onChange", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		const field = screen.getByLabelText(LABEL);
		await user.type(field, "kafea-beti");

		expect(field).toHaveAttribute("type", "password");
		expect(field).toHaveValue("kafea-beti");
		expect(field).toHaveAccessibleDescription("Pasahitza ez da zure gailutik ateratzen.");
	});

	it('shows it with "Erakutsi", which becomes "Ezkutatu" and says it is pressed', async () => {
		const user = userEvent.setup();
		render(<Harness />);

		const show = screen.getByRole("button", { name: "Erakutsi" });
		expect(show).toHaveAttribute("aria-pressed", "false");
		await user.click(show);

		expect(screen.getByLabelText(LABEL)).toHaveAttribute("type", "text");
		const hide = screen.getByRole("button", { name: "Ezkutatu" });
		expect(hide).toHaveAttribute("aria-pressed", "true");

		await user.click(hide);
		expect(screen.getByLabelText(LABEL)).toHaveAttribute("type", "password");
	});

	it("isn't offered for autofill or spell checking", () => {
		render(<Harness />);

		const field = screen.getByLabelText(LABEL);
		expect(field).toHaveAttribute("autocomplete", "off");
		expect(field).toHaveAttribute("spellcheck", "false");
		expect(field).toHaveAttribute("autocapitalize", "none");
	});

	it("announces an error in place of the hint, and marks the field invalid", () => {
		render(
			<PasswordField
				id="password"
				label={LABEL}
				value="kafea"
				onChange={vi.fn<(value: string) => void>()}
				hint="Pasahitza ez da zure gailutik ateratzen."
				error="Laburregia."
			/>,
		);

		expect(screen.getByLabelText(LABEL)).toBeInvalid();
		expect(screen.getByRole("alert")).toHaveTextContent("Laburregia.");
		expect(
			screen.queryByText("Pasahitza ez da zure gailutik ateratzen."),
		).not.toBeInTheDocument();
	});

	it("tells when the field is left", async () => {
		const user = userEvent.setup();
		const onBlur = vi.fn<() => void>();
		render(<Harness onBlur={onBlur} />);

		await user.click(screen.getByLabelText(LABEL));
		await user.tab();

		expect(onBlur).toHaveBeenCalledOnce();
	});
});
