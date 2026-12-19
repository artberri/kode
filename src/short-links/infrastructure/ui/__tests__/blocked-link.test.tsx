import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BlockedLink } from "../blocked-link";

describe("the blocked-link page", () => {
	it("says the link was blocked for safety", () => {
		render(<BlockedLink code="gure-denda" />);

		expect(
			screen.getByRole("heading", { level: 1, name: "Esteka hau blokeatuta dago." }),
		).toBeInTheDocument();
		expect(screen.getByText(/Segurtasunagatik blokeatu dugu/u)).toBeInTheDocument();
	});

	it("links the report form to the blocked link's code", () => {
		render(<BlockedLink code="gure-denda" />);

		expect(screen.getByRole("link", { name: "Salatu esteka hau" })).toHaveAttribute(
			"href",
			"/salatu?k=gure-denda",
		);
	});

	it("encodes a code the address bar carried, whatever it holds", () => {
		render(<BlockedLink code="a&b c" />);

		expect(screen.getByRole("link", { name: "Salatu esteka hau" })).toHaveAttribute(
			"href",
			"/salatu?k=a%26b+c",
		);
	});

	it("links the report form without a code when it has none", () => {
		render(<BlockedLink code={undefined} />);

		expect(screen.getByRole("link", { name: "Salatu esteka hau" })).toHaveAttribute(
			"href",
			"/salatu",
		);
	});

	it("leads to KODE's home page", () => {
		render(<BlockedLink code="gure-denda" />);

		expect(screen.getByRole("link", { name: "Ezagutu KODE.eus" })).toHaveAttribute("href", "/");
	});
});
