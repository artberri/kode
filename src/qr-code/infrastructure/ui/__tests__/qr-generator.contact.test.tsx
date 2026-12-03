import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { downloadButton, pickType, preview, setup } from "../__testing__/qr-generator.harness";

const FIRST_NAME = "Izena";
const OPTIONAL = " (aukerakoa)";

function field(label: string): HTMLElement {
	return screen.getByRole("textbox", { name: label + OPTIONAL });
}

function section(title: string): HTMLDetailsElement {
	const details = screen.getByText(title, { selector: "summary" }).closest("details");
	if (details === null) {
		throw new Error(`${title} isn't a section`);
	}
	return details;
}

function scanLine(): HTMLElement | null {
	return screen.queryByText("Eskaneatzean:")?.closest("p") ?? null;
}

describe("QrGenerator's Kontaktua", () => {
	it("needs only a first name, and offers to save the contact", async () => {
		const { user } = setup();
		await pickType(user, "Kontaktua");
		expect(downloadButton()).toBeDisabled();

		await user.type(screen.getByRole("textbox", { name: FIRST_NAME }), "Miren");
		await user.type(field("Abizenak"), "Etxeberria Goñi");

		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: Miren Etxeberria Goñi kontaktua",
		);
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: Miren Etxeberria Goñi kontaktuetan gordetzea proposatuko du.",
		);
		expect(downloadButton()).toBeEnabled();
		expect(
			screen.getByText(/^Zenbat eta datu gehiago, orduan eta QR trinkoagoa/u),
		).toBeVisible();
	});

	it("opens Lana and keeps Webgunea, Helbidea and Oharra closed", async () => {
		const { user } = setup();
		await pickType(user, "Kontaktua");

		expect(section("Lana").open).toBe(true);
		expect(field("Erakundea")).toBeVisible();
		expect(section("Webgunea").open).toBe(false);
		expect(section("Helbidea").open).toBe(false);
		expect(section("Oharra").open).toBe(false);
	});

	it("adds the address once Helbidea is opened and filled, and keeps it closed", async () => {
		const { user } = setup();
		await pickType(user, "Kontaktua");
		await user.type(screen.getByRole("textbox", { name: FIRST_NAME }), "Miren");
		const nameOnly = preview().innerHTML;

		await user.click(screen.getByText("Helbidea", { selector: "summary" }));
		await user.type(field("Herria"), "Azpeitia");
		const withAddress = preview().innerHTML;
		expect(withAddress).not.toBe(nameOnly);

		await user.click(screen.getByText("Helbidea", { selector: "summary" }));
		expect(section("Helbidea").open).toBe(false);
		expect(field("Herria")).toHaveValue("Azpeitia");
		expect(preview().innerHTML).toBe(withAddress);
	});

	it("tells a wrong email once it is left", async () => {
		const { user } = setup();
		await pickType(user, "Kontaktua");
		await user.type(screen.getByRole("textbox", { name: FIRST_NAME }), "Miren");
		await user.type(field("Posta"), "miren@kafetegia");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();

		await user.tab();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Helbide hori ez da baliozkoa. Adibidez: izena@domeinua.eus",
		);
		expect(
			screen.getByRole("img", { name: "QR kodearen aurrebista, kontaktu baten zain" }),
		).toBeVisible();
	});

	it("says a card is too long under the first name, even with the note filled and closed", async () => {
		const { user } = setup();
		await pickType(user, "Kontaktua");
		await user.click(screen.getByText("Oharra", { selector: "summary" }));
		await user.type(screen.getByRole("textbox", { name: "Oharra" + OPTIONAL }), "Goizez");
		await user.click(screen.getByText("Oharra", { selector: "summary" }));

		await user.click(screen.getByRole("textbox", { name: FIRST_NAME }));
		await user.paste("M".repeat(1000));

		expect(screen.getByRole("alert")).toBeVisible();
		expect(screen.getByRole("alert")).toHaveTextContent(
			/^Kontaktu luzeegia QR baterako: kendu \d+ karaktere\.$/u,
		);
		expect(screen.getByRole("textbox", { name: FIRST_NAME })).toBeInvalid();
	});

	it("checks the phone with Telefonoa's rules", async () => {
		const { user } = setup();
		await pickType(user, "Kontaktua");
		await user.type(screen.getByRole("textbox", { name: FIRST_NAME }), "Miren");
		await user.type(screen.getByRole("textbox", { name: "Telefonoa" + OPTIONAL }), "600 11a");

		expect(screen.getByRole("alert")).toHaveTextContent("Zenbakiak eta + bakarrik.");
	});
});
