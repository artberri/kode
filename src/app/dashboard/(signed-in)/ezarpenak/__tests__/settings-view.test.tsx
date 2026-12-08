import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SettingsView } from "../settings-view";

const PROPS = {
	email: "ane@kode.eus",
	createdAt: new Date("2026-12-06T23:30:00.000Z"),
	exportFileName: "kode-datuak-2026-12-07.json",
	emailChanged: false,
	changeEmail: async () => await Promise.resolve({ status: "idle" } as const),
};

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

	it("says the address changed only when it just did", () => {
		const { rerender } = render(<SettingsView {...PROPS} />);
		expect(screen.queryByRole("status")).not.toBeInTheDocument();

		rerender(<SettingsView {...PROPS} emailChanged />);

		expect(screen.getByRole("status")).toHaveTextContent("Helbide elektronikoa aldatu da.");
	});

	it("is headed Ezarpenak", () => {
		render(<SettingsView {...PROPS} />);

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ezarpenak");
	});
});
