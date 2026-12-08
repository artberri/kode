import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SiteFooter } from "../site-footer";

describe("the site footer", () => {
	it("links to the terms and the privacy policy", () => {
		render(<SiteFooter />);
		expect(screen.getByRole("link", { name: "Erabilera-baldintzak" })).toHaveAttribute(
			"href",
			"/baldintzak",
		);
		expect(screen.getByRole("link", { name: "Pribatutasun-politika" })).toHaveAttribute(
			"href",
			"/pribatutasuna",
		);
	});

	it("puts the legal links in their own column, under the wordmark's tagline", () => {
		render(<SiteFooter />);
		const legal = screen.getByRole("navigation", { name: "Legala" });
		expect(legal).toContainElement(screen.getByRole("link", { name: "Pribatutasun-politika" }));
		expect(legal).toContainElement(screen.getByRole("link", { name: "Erabilera-baldintzak" }));
		expect(
			screen.getByText("Esteka-orriak, QR kodeak eta laburdurak, euskaraz."),
		).toBeInTheDocument();
	});

	it("links to the site's legal pages from the app host", () => {
		render(<SiteFooter siteHome="https://kode.eus/" />);
		expect(screen.getByRole("link", { name: "Erabilera-baldintzak" })).toHaveAttribute(
			"href",
			"https://kode.eus/baldintzak",
		);
		expect(screen.getByRole("link", { name: "Pribatutasun-politika" })).toHaveAttribute(
			"href",
			"https://kode.eus/pribatutasuna",
		);
	});
});
