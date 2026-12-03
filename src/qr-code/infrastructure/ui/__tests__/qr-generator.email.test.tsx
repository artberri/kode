import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { downloadButton, pickType, preview, setup } from "../__testing__/qr-generator.harness";

const TO = "Norentzat";
const SUBJECT = "Gaia (aukerakoa)";
const MESSAGE = "Mezua (aukerakoa)";
const EXAMPLE = "Adibidez: izena@domeinua.eus";

function field(name: string): HTMLElement {
	return screen.getByRole("textbox", { name });
}

function scanLine(): HTMLElement | null {
	return screen.queryByText("Eskaneatzean:")?.closest("p") ?? null;
}

describe("QrGenerator's E-maila", () => {
	it("asks for the recipient, and marks the subject and message optional", async () => {
		const { user } = setup();
		await pickType(user, "E-maila");

		expect(field(TO)).toHaveAttribute("type", "email");
		expect(field(TO)).toHaveAttribute("autocomplete", "email");
		expect(field(TO)).toHaveAccessibleDescription(EXAMPLE);
		expect(field(SUBJECT)).toHaveAccessibleDescription("Mezuaren gaia, laburra.");
		expect(field(MESSAGE)).toHaveAccessibleDescription(
			"Posta-aplikazioak mezua idatzita irekiko du; bidali aurretik alda daiteke.",
		);
		expect(screen.getByText("0/500")).toBeVisible();
	});

	it("opens a mail app to the address, with the message written", async () => {
		const { user } = setup();
		await pickType(user, "E-maila");

		await user.type(field(TO), "kaixo@kode.eus");
		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: mezua kaixo@kode.eus helbidera",
		);
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: posta-aplikazioa irekiko du kaixo@kode.eus helbidera idazteko.",
		);

		await user.type(field(SUBJECT), "Galdera bat");
		await user.type(field(MESSAGE), "Kaixo!");
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: posta-aplikazioa irekiko du kaixo@kode.eus helbidera idazteko, mezua idatzita.",
		);
		expect(downloadButton()).toBeEnabled();
	});

	it("stops the message at 500 characters", async () => {
		const { user } = setup();
		await pickType(user, "E-maila");

		await user.click(field(MESSAGE));
		await user.paste("a".repeat(501));

		expect(field(MESSAGE)).toHaveValue("a".repeat(500));
		expect(screen.getByText("500/500")).toBeVisible();
	});

	it("waits until the field is left to say an address isn't one", async () => {
		const { user } = setup();
		await pickType(user, "E-maila");

		await user.type(field(TO), "kaixo@kode");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		expect(field(TO)).toHaveAccessibleDescription(EXAMPLE);

		await user.tab();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Helbide hori ez da baliozkoa. Adibidez: izena@domeinua.eus",
		);
		expect(field(TO)).toBeInvalid();
		expect(
			screen.getByRole("img", {
				name: "QR kodearen aurrebista, helbide elektroniko baten zain",
			}),
		).toBeVisible();
		expect(downloadButton()).toBeDisabled();
	});
});
