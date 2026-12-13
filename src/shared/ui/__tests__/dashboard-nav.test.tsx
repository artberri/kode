import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DashboardNav, type DashboardNavItem } from "../dashboard-nav";

const ITEMS: readonly DashboardNavItem[] = [
	{ href: "/", label: "Hasiera", icon: "home", current: false },
	{ href: "/editorea", label: "Editorea", icon: "pencil", current: true },
	{ href: "/estatistikak", label: "Estatistikak", icon: "chart", current: false },
	{ href: "/ezarpenak", label: "Ezarpenak", icon: "settings", current: false },
];

const MORE = { moreLabel: "Gehiago", moreHeading: "Tresnak" };

/** Hasiera, Editorea, Laburdurak, Estatistikak and Ezarpenak, with Laburdurak under "Gehiago" on phones. */
function withLinks(current: string): readonly DashboardNavItem[] {
	const [home, editor, ...rest] = ITEMS.map((item) => ({
		...item,
		current: item.label === current,
	}));
	return [
		...(home === undefined || editor === undefined ? [] : [home, editor]),
		{
			href: "/laburdurak",
			label: "Laburdurak",
			icon: "short-link",
			current: current === "Laburdurak",
			more: "Esteka laburrak, aldagarriak",
		},
		...rest,
	];
}

/** The list the sections sit in: the sidebar's, and the bar's below `lg`. */
function sectionList(): HTMLElement {
	const [list] = within(screen.getByRole("navigation", { name: "Arbela" })).getAllByRole("list");
	if (list === undefined) {
		throw new Error("The navigation has no list");
	}
	return list;
}

/** The "Gehiago" button's `<details>`, which holds the sections that don't fit the bar. */
function moreMenu(): HTMLDetailsElement {
	const menu = screen.getByText("Gehiago").closest("details");
	if (menu === null) {
		throw new Error("No Gehiago menu");
	}
	return menu;
}

/** The "Gehiago" button: the `<summary>` of its list. */
function gehiagoButton(): HTMLElement {
	const summary = screen.getByText("Gehiago").closest("summary");
	if (summary === null) {
		throw new Error("No Gehiago button");
	}
	return summary;
}

/** The scrim over the page while Gehiago's list is open. */
function scrim(): Element {
	const element = moreMenu().querySelector("[data-dismiss]");
	if (element === null) {
		throw new Error("No scrim");
	}
	return element;
}

describe("DashboardNav", () => {
	it("links to every section, in order, in a navigation named for the dashboard", () => {
		render(<DashboardNav label="Arbela" items={ITEMS} />);

		const nav = screen.getByRole("navigation", { name: "Arbela" });
		const links = within(nav).getAllByRole("link");
		expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
			["Hasiera", "/"],
			["Editorea", "/editorea"],
			["Estatistikak", "/estatistikak"],
			["Ezarpenak", "/ezarpenak"],
		]);
	});

	it("marks the current section, and only that one, for assistive technology", () => {
		render(<DashboardNav label="Arbela" items={ITEMS} />);

		expect(screen.getByRole("link", { name: "Editorea" })).toHaveAttribute(
			"aria-current",
			"page",
		);
		for (const name of ["Hasiera", "Estatistikak", "Ezarpenak"]) {
			expect(screen.getByRole("link", { name })).not.toHaveAttribute("aria-current");
		}
	});

	it("reaches every section with the Tab key, in order", async () => {
		const user = userEvent.setup();
		render(<DashboardNav label="Arbela" items={ITEMS} />);

		await user.tab();
		expect(screen.getByRole("link", { name: "Hasiera" })).toHaveFocus();
		await user.tab();
		expect(screen.getByRole("link", { name: "Editorea" })).toHaveFocus();
		await user.tab();
		expect(screen.getByRole("link", { name: "Estatistikak" })).toHaveFocus();
		await user.tab();
		expect(screen.getByRole("link", { name: "Ezarpenak" })).toHaveFocus();
	});

	it("has no Gehiago button when every section fits the bar", () => {
		render(<DashboardNav label="Arbela" items={ITEMS} {...MORE} />);

		expect(screen.queryByText("Gehiago")).not.toBeInTheDocument();
	});

	describe("with sections that don't fit the phone's bar", () => {
		it("lists every section in order in the sidebar, where they all fit", () => {
			render(<DashboardNav label="Arbela" items={withLinks("Hasiera")} {...MORE} />);

			expect(
				within(sectionList())
					.getAllByRole("link")
					.filter((link) => link.closest("details") === null)
					.map((link) => link.textContent),
			).toEqual(["Hasiera", "Editorea", "Laburdurak", "Estatistikak", "Ezarpenak"]);
		});

		it("keeps them out of the phone's bar, whose fifth button, Gehiago, lists them", () => {
			render(<DashboardNav label="Arbela" items={withLinks("Hasiera")} {...MORE} />);

			const inSidebar = within(sectionList()).getByRole("link", { name: "Laburdurak" });
			expect(inSidebar.closest("li")).toHaveClass("max-lg:hidden");
			expect(moreMenu()).toHaveClass("lg:hidden");
			expect(within(moreMenu()).getByRole("link", { name: /Laburdurak/u })).toHaveAttribute(
				"href",
				"/laburdurak",
			);
			expect(
				within(moreMenu()).getByText("Esteka laburrak, aldagarriak"),
			).toBeInTheDocument();
			expect(
				within(moreMenu()).getByRole("heading", { name: "Tresnak" }),
			).toBeInTheDocument();
		});

		it("makes Gehiago look selected while one of its sections is the current page", () => {
			const { rerender } = render(
				<DashboardNav label="Arbela" items={withLinks("Laburdurak")} {...MORE} />,
			);

			expect(screen.getByText("Gehiago").closest("summary")).toHaveAttribute("data-current");
			expect(within(moreMenu()).getByRole("link", { name: /Laburdurak/u })).toHaveAttribute(
				"aria-current",
				"page",
			);

			rerender(<DashboardNav label="Arbela" items={withLinks("Hasiera")} {...MORE} />);
			expect(screen.getByText("Gehiago").closest("summary")).not.toHaveAttribute(
				"data-current",
			);
		});

		it("opens Gehiago with a press, and Escape closes it and returns focus to it", async () => {
			const user = userEvent.setup();
			render(<DashboardNav label="Arbela" items={withLinks("Hasiera")} {...MORE} />);
			const summary = gehiagoButton();

			await user.click(summary);
			expect(moreMenu().open).toBe(true);

			await user.tab();
			await user.keyboard("{Escape}");
			expect(moreMenu().open).toBe(false);
			expect(summary).toHaveFocus();
		});

		it("closes Gehiago with a press on the dimmed page around its list, but not on the list", async () => {
			const user = userEvent.setup();
			render(<DashboardNav label="Arbela" items={withLinks("Hasiera")} {...MORE} />);
			await user.click(gehiagoButton());

			await user.click(within(moreMenu()).getByRole("heading", { name: "Tresnak" }));
			expect(moreMenu().open).toBe(true);

			await user.pointer({ keys: "[MouseLeft]", target: scrim() });
			expect(moreMenu().open).toBe(false);
		});
	});
});
