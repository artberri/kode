import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SettingsView } from "../settings-view";

const PROPS = {
	email: "ane@kode.eus",
	createdAt: new Date("2026-12-06T23:30:00.000Z"),
	exportFileName: "kode-datuak-2026-12-07.json",
	emailChanged: false,
	changeEmail: async () => await Promise.resolve({ status: "idle" } as const),
	deleteAccount: async () => await Promise.resolve({ status: "idle" } as const),
};

/** What the page's status lines say: each form's submit button has one, empty until it sends. */
function announced() {
	return screen.getAllByRole("status").map((status) => status.textContent);
}

describe("SettingsView", () => {
	it("shows the account's address, and the day it was created in the Basque Country", () => {
		render(<SettingsView {...PROPS} />);

		const account = screen.getByRole("region", { name: "Kontua" });
		expect(within(account).getByText("ane@kode.eus")).toBeInTheDocument();
		const created = within(account).getByText("2026/12/07");
		expect(created).toHaveAttribute("datetime", "2026-12-06T23:30:00.000Z");
	});

	it("offers the data as a file to download, named for today", () => {
		render(<SettingsView {...PROPS} />);

		const data = screen.getByRole("region", { name: "Zure datuak" });
		expect(within(data).getByRole("link", { name: "Deskargatu datuak" })).toHaveAttribute(
			"href",
			"/ezarpenak/esportatu",
		);
		expect(within(data).getByText("kode-datuak-2026-12-07.json")).toBeInTheDocument();
	});

	it("puts the button that changes the address in the address's row", () => {
		render(<SettingsView {...PROPS} />);

		const account = screen.getByRole("region", { name: "Kontua" });
		expect(within(account).getByRole("button", { name: "Aldatu" })).toBeInTheDocument();
	});

	it("offers to delete the account in the data group, saying it can't be undone", () => {
		render(<SettingsView {...PROPS} />);

		const data = screen.getByRole("region", { name: "Zure datuak" });
		expect(within(data).getByRole("button", { name: "Ezabatu kontua…" })).toBeInTheDocument();
		expect(within(data).getByText(/ezin da desegin/u)).toBeInTheDocument();
	});

	it("says the address changed only when it just did", () => {
		const changed = "Helbide elektronikoa aldatu da.";
		const { rerender } = render(<SettingsView {...PROPS} />);
		expect(announced()).not.toContain(changed);

		rerender(<SettingsView {...PROPS} emailChanged />);

		expect(announced()).toContain(changed);
	});

	it("is headed Ezarpenak", () => {
		render(<SettingsView {...PROPS} />);

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ezarpenak");
	});
});
