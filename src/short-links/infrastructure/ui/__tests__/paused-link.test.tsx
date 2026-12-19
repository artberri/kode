import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PausedLink } from "../paused-link";

describe("the paused-link page", () => {
	it("says the link is paused", () => {
		render(<PausedLink code="gure-denda" />);

		expect(
			screen.getByRole("heading", { level: 1, name: "Esteka hau etenda dago." }),
		).toBeInTheDocument();
	});

	it("links the report form to the paused link's code", () => {
		render(<PausedLink code="gure-denda" />);

		expect(screen.getByRole("link", { name: "Salatu esteka hau" })).toHaveAttribute(
			"href",
			"/salatu?k=gure-denda",
		);
	});

	it("encodes a code the address bar carried, whatever it holds", () => {
		render(<PausedLink code="a&b c" />);

		expect(screen.getByRole("link", { name: "Salatu esteka hau" })).toHaveAttribute(
			"href",
			"/salatu?k=a%26b+c",
		);
	});

	it("links the report form without a code when it has none", () => {
		render(<PausedLink code={undefined} />);

		expect(screen.getByRole("link", { name: "Salatu esteka hau" })).toHaveAttribute(
			"href",
			"/salatu",
		);
	});

	it("leads to KODE's home page", () => {
		render(<PausedLink code="gure-denda" />);

		expect(screen.getByRole("link", { name: "Ezagutu KODE.eus" })).toHaveAttribute("href", "/");
	});
});
