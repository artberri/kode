import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SectionNav } from "../section-nav";

const navigation = vi.hoisted(() => ({ segment: null as string | null }));

// The segment under the signed-in layout is Next.js's to give; the test picks it.
vi.mock("next/navigation", () => ({
	useSelectedLayoutSegment: () => navigation.segment,
}));

function sidebarLinks(): readonly HTMLElement[] {
	return within(screen.getByRole("navigation", { name: "Arbela" }))
		.getAllByRole("link")
		.filter((link) => link.closest("details") === null);
}

function moreMenu(): HTMLElement {
	const menu = screen.getByText("Gehiago").closest("details");
	if (menu === null) {
		throw new Error("No Gehiago menu");
	}
	return menu;
}

describe("SectionNav", () => {
	beforeEach(() => {
		navigation.segment = null;
	});

	it("lists Hasiera, Editorea, Laburdurak, QR kodeak, Estatistikak and Ezarpenak in the sidebar", () => {
		render(<SectionNav />);

		expect(sidebarLinks().map((link) => [link.textContent, link.getAttribute("href")])).toEqual(
			[
				["Hasiera", "/"],
				["Editorea", "/editorea"],
				["Laburdurak", "/laburdurak"],
				["QR kodeak", "/qr-kodeak"],
				["Estatistikak", "/estatistikak"],
				["Ezarpenak", "/ezarpenak"],
			],
		);
	});

	it("puts Laburdurak and QR kodeak under Gehiago on phones", () => {
		render(<SectionNav />);

		expect(within(moreMenu()).getByRole("link", { name: /Laburdurak/u })).toHaveAttribute(
			"href",
			"/laburdurak",
		);
		expect(within(moreMenu()).getByRole("link", { name: /QR kodeak/u })).toHaveAttribute(
			"href",
			"/qr-kodeak",
		);
		expect(moreMenu()).toHaveTextContent("Inprimatu ondoren ere aldagarriak");
	});

	it("marks QR kodeak, and Gehiago with it, on the QR codes page", () => {
		navigation.segment = "qr-kodeak";
		render(<SectionNav />);

		for (const link of screen.getAllByRole("link", { name: /QR kodeak/u })) {
			expect(link).toHaveAttribute("aria-current", "page");
		}
		expect(screen.getByText("Gehiago").closest("summary")).toHaveAttribute("data-current");
	});

	it("marks Laburdurak, and Gehiago with it, on the links pages", () => {
		navigation.segment = "laburdurak";
		render(<SectionNav />);

		for (const link of screen.getAllByRole("link", { name: /Laburdurak/u })) {
			expect(link).toHaveAttribute("aria-current", "page");
		}
		expect(screen.getByText("Gehiago").closest("summary")).toHaveAttribute("data-current");
		expect(screen.getByRole("link", { name: "Hasiera" })).not.toHaveAttribute("aria-current");
	});
});
