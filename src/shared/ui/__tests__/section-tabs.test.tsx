import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SectionTabs } from "../section-tabs";

const ITEMS = [
	{ href: "/laburdurak/abc234", label: "Laburdura", icon: "link", current: true },
	{ href: "/laburdurak/abc234/qr", label: "QR kodea", icon: "scan", current: false },
] as const;

describe("SectionTabs", () => {
	it("is a labelled navigation of page links", () => {
		render(<SectionTabs label="Laburdura" items={ITEMS} />);

		const nav = screen.getByRole("navigation", { name: "Laburdura" });
		const links = within(nav).getAllByRole("link");
		expect(links.map((link) => link.textContent)).toStrictEqual(["Laburdura", "QR kodea"]);
		expect(links[1]).toHaveAttribute("href", "/laburdurak/abc234/qr");
	});

	it("marks the current page, and only it", () => {
		render(<SectionTabs label="Laburdura" items={ITEMS} />);

		expect(screen.getByRole("link", { name: "Laburdura" })).toHaveAttribute(
			"aria-current",
			"page",
		);
		expect(screen.getByRole("link", { name: "QR kodea" })).not.toHaveAttribute("aria-current");
	});
});
