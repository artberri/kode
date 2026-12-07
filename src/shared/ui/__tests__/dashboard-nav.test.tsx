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
});
