import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OpenPageLink } from "../open-page-link";

describe("OpenPageLink", () => {
	it("links to the page as visitors see it, in a new tab, and says so", () => {
		render(<OpenPageLink name="izena" href="https://kode.eus/izena" />);

		const link = screen.getByRole("link", {
			name: "Ireki orria kode.eus/izena (fitxa berrian irekiko da)",
		});
		expect(link).toHaveAttribute("href", "https://kode.eus/izena");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noreferrer");
	});
});
