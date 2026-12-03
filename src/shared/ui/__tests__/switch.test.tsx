import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Switch } from "../switch";

const LABEL = "Sare ezkutua da";

function Harness({ disabled = false }: { readonly disabled?: boolean }) {
	const [checked, setChecked] = useState(false);
	return (
		<Switch
			id="hidden"
			label={LABEL}
			checked={checked}
			onChange={setChecked}
			hint="Aktibatu bakarrik zure sarea zerrendan agertzen ez bada."
			disabled={disabled}
		/>
	);
}

describe("Switch", () => {
	it("is a switch named by its label and described by its hint, off by default", () => {
		render(<Harness />);

		const toggle = screen.getByRole("switch", { name: LABEL });
		expect(toggle).not.toBeChecked();
		expect(toggle).toHaveAccessibleDescription(
			"Aktibatu bakarrik zure sarea zerrendan agertzen ez bada.",
		);
	});

	it("turns on and off with a click on its label or with Space", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByText(LABEL));
		expect(screen.getByRole("switch", { name: LABEL })).toBeChecked();

		await user.keyboard(" ");
		expect(screen.getByRole("switch", { name: LABEL })).not.toBeChecked();
	});

	it("can be disabled", async () => {
		const user = userEvent.setup();
		render(<Harness disabled />);

		await user.click(screen.getByText(LABEL));

		expect(screen.getByRole("switch", { name: LABEL })).toBeDisabled();
		expect(screen.getByRole("switch", { name: LABEL })).not.toBeChecked();
	});
});
