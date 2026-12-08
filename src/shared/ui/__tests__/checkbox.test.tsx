import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Checkbox, type CheckboxProps } from "../checkbox";

/** A checkbox that keeps its own state, as a form holding it would. */
function Controlled(props: Omit<CheckboxProps, "checked" | "onChange">) {
	const [checked, setChecked] = useState(false);
	return <Checkbox {...props} checked={checked} onChange={setChecked} />;
}

describe("Checkbox", () => {
	it("is a checkbox named by its label, unticked until clicked", async () => {
		const user = userEvent.setup();
		render(<Controlled id="terms">Egun osoa</Controlled>);

		const box = screen.getByRole("checkbox", { name: "Egun osoa" });
		expect(box).not.toBeChecked();

		await user.click(box);
		expect(box).toBeChecked();
		await user.click(screen.getByText("Egun osoa"));
		expect(box).not.toBeChecked();
	});

	it("keeps links in its label as links, which don't tick it", async () => {
		const user = userEvent.setup();
		render(
			<Controlled id="terms">
				<a href="https://kode.eus/baldintzak">Erabilera-baldintzak</a> onartzen ditut
			</Controlled>,
		);

		const link = screen.getByRole("link", { name: "Erabilera-baldintzak" });
		expect(link).toHaveAttribute("href", "https://kode.eus/baldintzak");
		expect(
			screen.getByRole("checkbox", { name: "Erabilera-baldintzak onartzen ditut" }),
		).toBeInTheDocument();
		link.addEventListener("click", (event) => {
			event.preventDefault();
		});
		await user.click(link);
		expect(screen.getByRole("checkbox")).not.toBeChecked();
	});

	it('posts "on" under its name when ticked, and nothing when not', async () => {
		const user = userEvent.setup();
		render(
			<form aria-label="Inprimakia">
				<Controlled id="terms" name="terms">
					Onartzen dut
				</Controlled>
			</form>,
		);
		const form = screen.getByRole<HTMLFormElement>("form", { name: "Inprimakia" });
		const posted = () => new FormData(form);

		expect(posted().has("terms")).toBe(false);
		await user.click(screen.getByRole("checkbox"));
		expect(posted().get("terms")).toBe("on");
	});

	it("is required when it must be ticked", () => {
		render(
			<Controlled id="terms" required>
				Onartzen dut
			</Controlled>,
		);

		expect(screen.getByRole("checkbox")).toBeRequired();
	});

	it("says what is wrong, announced and tied to the box", () => {
		render(
			<Controlled id="terms" error="Onartu behar duzu.">
				Onartzen dut
			</Controlled>,
		);

		const box = screen.getByRole("checkbox");
		expect(screen.getByRole("alert")).toHaveTextContent("Onartu behar duzu.");
		expect(box).toHaveAccessibleDescription("Onartu behar duzu.");
		expect(box).toBeInvalid();
	});

	it("is valid and described by nothing without an error", () => {
		render(<Controlled id="terms">Onartzen dut</Controlled>);

		const box = screen.getByRole("checkbox");
		expect(box).toBeValid();
		expect(box).not.toHaveAttribute("aria-describedby");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("stays ticked when its form resets, as React resets a form after its action", async () => {
		const user = userEvent.setup();
		render(
			<form aria-label="Inprimakia">
				<Controlled id="terms" name="terms">
					Onartzen dut
				</Controlled>
			</form>,
		);
		const box = screen.getByRole("checkbox");
		await user.click(box);

		screen.getByRole<HTMLFormElement>("form", { name: "Inprimakia" }).reset();

		await vi.waitFor(() => {
			expect(box).toBeChecked();
		});
	});
});
