import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ShortLinkTabs } from "../short-link-tabs";

function tabs() {
	return screen
		.getAllByRole("link")
		.map((tab) => [
			tab.textContent,
			tab.getAttribute("href"),
			tab.getAttribute("aria-current"),
		]);
}

describe("ShortLinkTabs", () => {
	it("links the link's three pages, marking Laburdura on its own", () => {
		render(<ShortLinkTabs code="abc234" current="link" />);

		expect(screen.getByRole("navigation", { name: "Laburdura" })).toBeInTheDocument();
		expect(tabs()).toStrictEqual([
			["Laburdura", "/laburdurak/abc234", "page"],
			["QR kodea", "/laburdurak/abc234/qr", null],
			["Estatistikak", "/laburdurak/abc234/estatistikak", null],
		]);
	});

	it.each([
		{ current: "qr", name: "QR kodea" },
		{ current: "stats", name: "Estatistikak" },
	] as const)("marks $name on its page", ({ current, name }) => {
		render(<ShortLinkTabs code="abc234" current={current} />);

		expect(screen.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
		expect(screen.getByRole("link", { name: "Laburdura" })).not.toHaveAttribute("aria-current");
	});
});
