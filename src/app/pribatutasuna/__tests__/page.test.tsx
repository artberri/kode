import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PrivacyPage, { generateMetadata } from "../page";

describe("the privacy page", () => {
	it("opens with its title and the date of the version in force", () => {
		render(<PrivacyPage />);
		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
			"Pribatutasun-politika eta cookieak",
		);
		expect(screen.getByText(/^Azken eguneratzea:/u)).toBeInTheDocument();
	});

	it("lists its sections, each linking to a heading on the page", () => {
		render(<PrivacyPage />);
		const links = within(screen.getByRole("navigation", { name: "Aurkibidea" })).getAllByRole(
			"link",
		);
		const sections = screen
			.getAllByRole("heading", { level: 2 })
			.filter((heading) => heading.id !== "aurkibidea");
		expect(links).toHaveLength(8);
		expect(links.map((link) => link.getAttribute("href"))).toEqual(
			sections.map((heading) => `#${heading.id}`),
		);
	});

	it("links to the terms", () => {
		render(<PrivacyPage />);
		expect(screen.getByRole("link", { name: "erabilera-baldintzetan" })).toHaveAttribute(
			"href",
			"/baldintzak",
		);
	});

	it("names both cookies in a table", () => {
		render(<PrivacyPage />);
		const table = within(screen.getByRole("table"));
		expect(table.getByRole("cell", { name: "__Host-kode_session" })).toBeInTheDocument();
		expect(table.getByRole("cell", { name: "__Host-kode_challenge" })).toBeInTheDocument();
	});

	it("names itself in the title", () => {
		expect(generateMetadata().title).toBe("Pribatutasun-politika eta cookieak");
	});
});
