import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OverflowMenu, OverflowMenuButton, OverflowMenuLink } from "../overflow-menu";

function Menu() {
	return (
		<OverflowMenu label="Aukera gehiago: Udaberriko kontzertua">
			<OverflowMenuLink href="https://kode.eus/k/abc234" icon="external-link" newTab>
				Ireki
			</OverflowMenuLink>
			<form aria-label="Eten" action={vi.fn<() => void>()}>
				<OverflowMenuButton icon="pause">Eten</OverflowMenuButton>
			</form>
		</OverflowMenu>
	);
}

/** The menu's button: the `<summary>` of its `<details>`, named by its label. */
function menuButton(): HTMLElement {
	return screen.getByLabelText("Aukera gehiago: Udaberriko kontzertua");
}

function menu(): HTMLDetailsElement {
	const details = menuButton().closest("details");
	if (details === null) {
		throw new Error("The menu is no <details>");
	}
	return details;
}

describe("OverflowMenu", () => {
	it("is a closed <details>, so its button opens it without JavaScript", () => {
		render(<Menu />);

		expect(menuButton().tagName).toBe("SUMMARY");
		expect(menu().open).toBe(false);
	});

	it("holds its links and buttons by their names, a new-tab link saying so", () => {
		render(<Menu />);

		const open = within(menu()).getByRole("link", { name: /Ireki/u });
		expect(open).toHaveAttribute("href", "https://kode.eus/k/abc234");
		expect(open).toHaveAttribute("target", "_blank");
		expect(open).toHaveAttribute("rel", "noopener noreferrer");
		expect(open).toHaveAccessibleName("Ireki (fitxa berrian irekiko da)");
		expect(within(menu()).getByRole("button", { name: "Eten" })).toHaveAttribute(
			"type",
			"submit",
		);
	});

	it("opens with a press, and Escape closes it and returns focus to its button", async () => {
		const user = userEvent.setup();
		render(<Menu />);

		await user.click(menuButton());
		expect(menu().open).toBe(true);

		await user.tab();
		expect(within(menu()).getByRole("link", { name: /Ireki/u })).toHaveFocus();
		await user.keyboard("{Escape}");
		expect(menu().open).toBe(false);
		expect(menuButton()).toHaveFocus();
	});

	it("closes when a press lands outside it", async () => {
		const user = userEvent.setup();
		render(
			<>
				<Menu />
				<p>Kanpoan</p>
			</>,
		);

		await user.click(menuButton());
		await user.click(screen.getByText("Kanpoan"));

		expect(menu().open).toBe(false);
	});
});
