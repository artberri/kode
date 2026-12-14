import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import NotFound from "../not-found";

describe("the 404 page", () => {
	it("says the page wasn't found, and why it may be", () => {
		render(<NotFound />);

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
			"Eskatutako orrialdea ez da aurkitu",
		);
		expect(screen.getByText("404 · Ez da aurkitu")).toBeInTheDocument();
		expect(
			screen.getByText(
				"Agian helbidea gaizki idatzita dago, orria ezabatu egin da edo ez duzu ikusteko baimenik.",
			),
		).toBeInTheDocument();
	});

	it("has one way out, to the home page, and no navigation", () => {
		render(<NotFound />);

		const links = screen.getAllByRole("link");
		expect(links).toHaveLength(1);
		expect(links[0]).toHaveAccessibleName("Joan hasierara");
		expect(links[0]).toHaveAttribute("href", "/");
		expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
	});
});
