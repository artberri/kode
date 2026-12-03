import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DateTimeField } from "../date-time-field";

function noop() {
	// Not called in these tests.
}

describe("DateTimeField", () => {
	it("asks for a date and a time, named by its label", () => {
		render(
			<DateTimeField id="start" label="Hasiera" value="2026-12-12T19:00" onChange={noop} />,
		);

		const input = screen.getByLabelText("Hasiera");
		expect(input).toHaveAttribute("type", "datetime-local");
		expect(input).toHaveValue("2026-12-12T19:00");
	});

	it("asks for a date only with allDay", () => {
		render(
			<DateTimeField id="start" label="Hasiera" value="2026-12-12" onChange={noop} allDay />,
		);

		expect(screen.getByLabelText("Hasiera")).toHaveAttribute("type", "date");
	});

	it("passes min and max to the browser's picker", () => {
		render(
			<DateTimeField
				id="end"
				label="Amaiera"
				value=""
				onChange={noop}
				min="2026-12-12T19:00"
				max="2026-12-31T23:59"
			/>,
		);

		expect(screen.getByLabelText("Amaiera")).toHaveAttribute("min", "2026-12-12T19:00");
		expect(screen.getByLabelText("Amaiera")).toHaveAttribute("max", "2026-12-31T23:59");
	});

	it("marks an optional field in its label", () => {
		render(<DateTimeField id="end" label="Amaiera" optional value="" onChange={noop} />);

		expect(screen.getByLabelText("Amaiera (aukerakoa)")).toBeInTheDocument();
	});

	it("is described by its hint, and an error wins and is announced", () => {
		const { rerender } = render(
			<DateTimeField
				id="end"
				label="Amaiera"
				value=""
				onChange={noop}
				hint="Aukerakoa da."
			/>,
		);
		expect(screen.getByLabelText("Amaiera")).toHaveAccessibleDescription("Aukerakoa da.");

		rerender(
			<DateTimeField
				id="end"
				label="Amaiera"
				value=""
				onChange={noop}
				hint="Aukerakoa da."
				error="Amaiera hasieraren ondoren da."
			/>,
		);
		expect(screen.getByRole("alert")).toHaveTextContent("Amaiera hasieraren ondoren da.");
		expect(screen.getByLabelText("Amaiera")).toBeInvalid();
	});

	it("calls onChange with the value the picker gives", () => {
		const onChange = vi.fn<(value: string) => void>();
		render(<DateTimeField id="start" label="Hasiera" value="" onChange={onChange} />);

		// The browser's picker can't be typed into in happy-dom, so change the value as it would.
		fireEvent.change(screen.getByLabelText("Hasiera"), {
			target: { value: "2026-12-12T19:00" },
		});

		expect(onChange).toHaveBeenCalledWith("2026-12-12T19:00");
	});
});
