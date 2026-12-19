import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SoonPanel } from "../soon-panel";

describe("SoonPanel", () => {
	it("says what is coming, marked as coming soon", () => {
		render(
			<SoonPanel
				icon="chart"
				title="Estatistikak"
				text="Klik bakoitza hemen ikusiko duzu."
			/>,
		);

		expect(screen.getByRole("heading", { name: "Estatistikak" })).toBeInTheDocument();
		expect(screen.getByText("Klik bakoitza hemen ikusiko duzu.")).toBeInTheDocument();
		expect(screen.getByText("laster")).toBeInTheDocument();
	});

	it("has no control, so nothing in it seems to work", () => {
		render(
			<SoonPanel
				icon="chart"
				title="Estatistikak"
				text="Klik bakoitza hemen ikusiko duzu."
			/>,
		);

		expect(screen.queryByRole("button")).not.toBeInTheDocument();
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
	});
});
