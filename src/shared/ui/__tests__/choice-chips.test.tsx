import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ChoiceChips, type ChoiceChipsProps } from "../choice-chips";

type Kind = "link" | "text" | "wifi";

const ITEMS = [
	{ value: "link", label: "Esteka", icon: "link" },
	{ value: "text", label: "Testua", icon: "text" },
	{ value: "wifi", label: "WiFi" },
] as const;

const LEGEND = "Zer partekatu nahi duzu?";

function Harness(props: Partial<Pick<ChoiceChipsProps<Kind>, "hideLegend" | "hint">>) {
	const [value, setValue] = useState<Kind>("link");
	return (
		<ChoiceChips
			name="content-type"
			legend={LEGEND}
			items={ITEMS}
			value={value}
			onChange={setValue}
			{...props}
		/>
	);
}

function iconOf(name: string): SVGElement | null | undefined {
	return screen.getByRole("radio", { name }).closest("label")?.querySelector("svg");
}

type Many = Kind | "phone" | "sms";
const MORE = {
	label: "Gehiago",
	items: [
		{ value: "phone", label: "Telefonoa", icon: "phone" },
		{ value: "sms", label: "SMSa", icon: "sms" },
	],
} as const;

/** The values of the radios on show, in order. */
function values(): (string | null)[] {
	return screen.getAllByRole("radio").map((radio) => radio.getAttribute("value"));
}

function MoreHarness({ initial = "link" }: { readonly initial?: Many }) {
	const [value, setValue] = useState<Many>(initial);
	return (
		<ChoiceChips<Many>
			name="content-type"
			legend={LEGEND}
			items={ITEMS}
			more={MORE}
			value={value}
			onChange={setValue}
		/>
	);
}

describe("ChoiceChips", () => {
	it("is a radio group named by its visible legend, with the value checked", () => {
		render(<Harness />);

		expect(screen.getByRole("group", { name: LEGEND })).toBeVisible();
		expect(screen.getByText(LEGEND)).not.toHaveClass("sr-only");
		expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual([
			"link",
			"text",
			"wifi",
		]);
		expect(screen.getByRole("radio", { name: "Esteka" })).toBeChecked();
	});

	it("keeps the legend for screen readers only when asked", () => {
		render(<Harness hideLegend />);

		expect(screen.getByRole("group", { name: LEGEND })).toBeVisible();
		expect(screen.getByText(LEGEND)).toHaveClass("sr-only");
	});

	it("draws an icon only for the items that have one, hidden from assistive tech", () => {
		render(<Harness />);

		expect(iconOf("Esteka")).toHaveAttribute("aria-hidden", "true");
		expect(iconOf("Testua")).toHaveAttribute("aria-hidden", "true");
		expect(iconOf("WiFi")).toBeNull();
	});

	it("changes the choice with the arrow keys", async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole("radio", { name: "Esteka" }));

		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "Testua" })).toBeChecked();

		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "WiFi" })).toBeChecked();
	});

	it("calls onChange with the picked value", async () => {
		const user = userEvent.setup();
		const onChange = vi.fn<(value: Kind) => void>();
		render(
			<ChoiceChips
				name="content-type"
				legend={LEGEND}
				items={ITEMS}
				value="link"
				onChange={onChange}
			/>,
		);

		await user.click(screen.getByRole("radio", { name: "Testua" }));

		expect(onChange).toHaveBeenCalledExactlyOnceWith("text");
	});

	it("describes the group with its hint", () => {
		render(<Harness hint="Aukeratu mota bat." />);

		expect(screen.getByRole("group", { name: LEGEND })).toHaveAccessibleDescription(
			"Aukeratu mota bat.",
		);
	});
	describe("with more items behind Gehiago", () => {
		it("shows the first items and a collapsed Gehiago button", () => {
			render(<MoreHarness />);

			expect(values()).toEqual(["link", "text", "wifi"]);
			expect(screen.getByRole("button", { name: "Gehiago" })).toHaveAttribute(
				"aria-expanded",
				"false",
			);
		});

		it("reveals the rest after the first items, and hands focus to the first of them", async () => {
			const user = userEvent.setup();
			render(<MoreHarness />);

			await user.click(screen.getByRole("button", { name: "Gehiago" }));

			expect(values()).toEqual(["link", "text", "wifi", "phone", "sms"]);
			expect(screen.queryByRole("button", { name: "Gehiago" })).not.toBeInTheDocument();
			expect(screen.getByRole("radio", { name: "Telefonoa" })).toHaveFocus();
			expect(screen.getByRole("radio", { name: "Esteka" })).toBeChecked();
		});

		it("shows every item, with no button, while one of the rest is checked", () => {
			render(<MoreHarness initial="sms" />);

			expect(values()).toEqual(["link", "text", "wifi", "phone", "sms"]);
			expect(screen.getByRole("radio", { name: "SMSa" })).toBeChecked();
			expect(screen.queryByRole("button", { name: "Gehiago" })).not.toBeInTheDocument();
		});
	});
});
