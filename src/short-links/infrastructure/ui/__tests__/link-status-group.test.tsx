import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FormAction, StatusChangeAnswer } from "../../web/link-list-handlers";
import { LinkStatusGroup } from "../link-status-group";
import { LinkStatusProvider } from "../link-status-switch";

const LINKS = {
	active: { code: "abc234", status: "active" },
	paused: { code: "abc234", status: "paused" },
} as const;

function setup(status: "active" | "paused" = "active") {
	render(
		<LinkStatusProvider
			code="abc234"
			active={status === "active"}
			pause={vi.fn<FormAction<StatusChangeAnswer<"paused">>>()}
			resume={vi.fn<FormAction<StatusChangeAnswer<"resumed">>>()}
		>
			<LinkStatusGroup link={LINKS[status]} />
		</LinkStatusProvider>,
	);
	return screen.getByRole("region", { name: "Egoera" });
}

describe("LinkStatusGroup", () => {
	it("has the Aktibo switch, saying what pausing does", () => {
		const group = setup();

		const toggle = within(group).getByRole("switch", { name: "Aktibo" });
		expect(toggle).toBeChecked();
		expect(toggle).toHaveAccessibleDescription(/«Esteka hau etenda dago» orria ikusiko du/u);
	});

	it("is off for a paused link", () => {
		expect(within(setup("paused")).getByRole("switch", { name: "Aktibo" })).not.toBeChecked();
	});

	it("leads to the delete confirmation, saying what deleting does", () => {
		const group = setup();

		expect(within(group).getByRole("link", { name: "Ezabatu laburdura…" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234/ezabatu",
		);
		expect(group).toHaveTextContent("Kodea ez dugu inoiz berriro erabiliko.");
	});
});
