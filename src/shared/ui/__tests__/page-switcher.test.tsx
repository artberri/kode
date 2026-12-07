import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { PageSwitcher, type PageSwitcherPage } from "../page-switcher";

const TWO_PAGES: readonly PageSwitcherPage[] = [
	{ name: "izena", href: "/?orria=izena", current: true },
	{ name: "izena-denda", href: "/?orria=izena-denda", current: false },
];

function renderSwitcher(props: Partial<Parameters<typeof PageSwitcher>[0]> = {}) {
	return render(
		<>
			<PageSwitcher pages={TWO_PAGES} limit={3} newPageHref="/orri-berria" {...props}>
				<form method="post" action="/amaitu-saioa">
					<button type="submit">Amaitu saioa</button>
				</form>
			</PageSwitcher>
			<p>Kanpoan</p>
		</>,
	);
}

function switcherPanel(button: HTMLElement): HTMLElement {
	const id = CSS.escape(button.getAttribute("aria-controls") ?? "");
	const panel = document.querySelector(`#${id}`);
	if (!(panel instanceof HTMLElement)) {
		throw new TypeError("The button controls no panel.");
	}
	return panel;
}

describe("PageSwitcher", () => {
	it("starts closed, behind a button that names the current page", () => {
		renderSwitcher();

		const button = screen.getByRole("button", {
			name: /^Aldatu orria izena kode\.eus\/izena$/u,
		});
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(button).toHaveTextContent("izena");
		expect(screen.queryByRole("link", { name: /izena-denda/u })).not.toBeInTheDocument();
	});

	it("opens to list the pages, marking the current one, and a new page", async () => {
		const user = userEvent.setup();
		renderSwitcher();

		const button = screen.getByRole("button", { name: /^Aldatu orria/u });
		await user.click(button);

		const panel = within(switcherPanel(button));
		const links = panel.getAllByRole("link");
		expect(links.map((link) => link.getAttribute("href"))).toEqual([
			"/?orria=izena",
			"/?orria=izena-denda",
			"/orri-berria",
		]);
		expect(panel.getByRole("link", { name: /^izena kode\.eus\/izena$/u })).toHaveAttribute(
			"aria-current",
			"true",
		);
		expect(panel.getByRole("link", { name: /izena-denda/u })).not.toHaveAttribute(
			"aria-current",
		);
		expect(panel.getByRole("link", { name: /Orri berria/u })).toHaveTextContent("2 / 3 orri");
		expect(panel.getByRole("button", { name: "Amaitu saioa" })).toHaveAttribute(
			"type",
			"submit",
		);
	});

	it("offers no new page at the limit", async () => {
		const user = userEvent.setup();
		renderSwitcher({ limit: 2 });

		await user.click(screen.getByRole("button", { name: /^Aldatu orria/u }));

		expect(screen.queryByRole("link", { name: /Orri berria/u })).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Orri berria/u })).toBeDisabled();
	});

	it("offers only a disabled new page to an account with no page yet", async () => {
		const user = userEvent.setup();
		renderSwitcher({ pages: [], newPageHref: undefined });

		const button = screen.getByRole("button", { name: /^Aldatu orria/u });
		expect(button).toHaveTextContent("Zure orriak");
		await user.click(button);

		const panel = within(switcherPanel(button));
		expect(panel.queryByRole("link")).not.toBeInTheDocument();
		const newPage = panel.getByRole("button", { name: /Orri berria/u });
		expect(newPage).toBeDisabled();
		expect(newPage).toHaveTextContent("0 / 3 orri");
	});

	it("closes with Escape and gives the focus back to its button", async () => {
		const user = userEvent.setup();
		renderSwitcher();

		const button = screen.getByRole("button", { name: /^Aldatu orria/u });
		await user.click(button);
		await user.tab();
		await user.keyboard("{Escape}");

		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(button).toHaveFocus();
	});

	it("closes on a click outside it", async () => {
		const user = userEvent.setup();
		renderSwitcher();

		const button = screen.getByRole("button", { name: /^Aldatu orria/u });
		await user.click(button);
		await user.click(screen.getByText("Kanpoan"));

		expect(button).toHaveAttribute("aria-expanded", "false");
	});

	// Below `lg` the open switcher dims the page behind a backdrop that covers everything, its own
	// button too, and a phone has no Escape key: a tap on the backdrop must close it.
	it("closes on a tap on the dimmed page behind it", async () => {
		const user = userEvent.setup();
		renderSwitcher();

		const button = screen.getByRole("button", { name: /^Aldatu orria/u });
		await user.click(button);
		await user.click(screen.getByTestId("page-switcher-backdrop"));

		expect(button).toHaveAttribute("aria-expanded", "false");
	});
});
