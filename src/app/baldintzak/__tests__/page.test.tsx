import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import TermsPage, { generateMetadata } from "../page";

describe("the terms page", () => {
	it("opens with its title and the date of the version in force", () => {
		render(<TermsPage />);
		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Erabilera-baldintzak");
		expect(screen.getByText(/^Azken eguneratzea:/u)).toBeInTheDocument();
	});

	it("lists its sections, each linking to a heading on the page", () => {
		render(<TermsPage />);
		const links = within(screen.getByRole("navigation", { name: "Aurkibidea" })).getAllByRole(
			"link",
		);
		const sections = screen
			.getAllByRole("heading", { level: 2 })
			.filter((heading) => heading.id !== "aurkibidea");
		expect(links).toHaveLength(12);
		expect(links.map((link) => link.getAttribute("href"))).toEqual(
			sections.map((heading) => `#${heading.id}`),
		);
	});

	it("links to the privacy policy", () => {
		render(<TermsPage />);
		expect(screen.getByRole("link", { name: "pribatutasun-politikan" })).toHaveAttribute(
			"href",
			"/pribatutasuna",
		);
	});

	it("includes the respect rule", () => {
		render(<TermsPage />);
		expect(screen.getByRole("heading", { name: "6. Errespetua" })).toBeInTheDocument();
	});

	it("names itself in the title", () => {
		expect(generateMetadata().title).toBe("Erabilera-baldintzak");
	});
});
