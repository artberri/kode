import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { downloadButton, pickType, preview, setup } from "../__testing__/qr-generator.harness";

const NAME = "Sarearen izena";
const PASSWORD = "Pasahitza";
const HIDDEN = "Sare ezkutua da";

function scanLine(): HTMLElement | null {
	return screen.queryByText("Eskaneatzean:")?.closest("p") ?? null;
}

async function typeNetwork(
	user: ReturnType<typeof setup>["user"],
	name = "Kafetegia",
	password = "kafea-beti-2026",
) {
	await pickType(user, "Wifi");
	await user.type(screen.getByRole("textbox", { name: NAME }), name);
	await user.type(screen.getByLabelText(PASSWORD), password);
}

describe("QrGenerator's Wifi", () => {
	it("joins the network with its password, on WPA by default", async () => {
		const { user } = setup();
		await typeNetwork(user);

		expect(screen.getByRole("radio", { name: "WPA/WPA2/WPA3" })).toBeChecked();
		expect(screen.getByRole("group", { name: "Segurtasuna" })).toHaveAccessibleDescription(
			"Ez badakizu, utzi WPA: gaur egungo sare gehienek hori erabiltzen dute.",
		);
		expect(screen.getByLabelText(PASSWORD)).toHaveAccessibleDescription(
			"Pasahitza ez da zure gailutik ateratzen: QRa hemen bertan sortzen da.",
		);
		expect(preview()).toHaveAccessibleName("QR kodearen aurrebista: Kafetegia sarea");
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: Kafetegia sarera konektatzea proposatuko du, pasahitza idatzi gabe.",
		);
		expect(downloadButton()).toBeEnabled();
	});

	it("shows and hides the password", async () => {
		const { user } = setup();
		await typeNetwork(user);

		expect(screen.getByLabelText(PASSWORD)).toHaveAttribute("type", "password");
		await user.click(screen.getByRole("button", { name: "Erakutsi" }));

		expect(screen.getByLabelText(PASSWORD)).toHaveAttribute("type", "text");
		expect(screen.getByRole("button", { name: "Ezkutatu" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
	});

	it("removes the password field for an open network, and brings it back", async () => {
		const { user } = setup();
		await typeNetwork(user);

		await user.click(screen.getByRole("radio", { name: "Irekia" }));
		expect(screen.queryByLabelText(PASSWORD)).not.toBeInTheDocument();
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: Kafetegia sarera konektatzea proposatuko du.",
		);

		await user.click(screen.getByRole("radio", { name: "WPA/WPA2/WPA3" }));
		expect(screen.getByLabelText(PASSWORD)).toHaveValue("kafea-beti-2026");
	});

	it("waits until the password is left to say it doesn't fit the security", async () => {
		const { user } = setup();
		await typeNetwork(user, "Kafetegia", "kafea");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();

		await user.tab();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"WPA pasahitzak 8 eta 63 karaktere artean ditu.",
		);
		expect(
			screen.getByRole("img", { name: "QR kodearen aurrebista, wifi sare baten zain" }),
		).toBeVisible();

		await user.click(screen.getByRole("radio", { name: "WEP" }));
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		expect(preview()).toHaveAccessibleName("QR kodearen aurrebista: Kafetegia sarea");
	});

	it("words the WEP rule for a WEP password", async () => {
		const { user } = setup();
		await pickType(user, "Wifi");
		await user.click(screen.getByRole("radio", { name: "WEP" }));
		await user.type(screen.getByRole("textbox", { name: NAME }), "Kafetegia");
		await user.type(screen.getByLabelText(PASSWORD), "kafeak");
		await user.tab();

		expect(screen.getByRole("alert")).toHaveTextContent(
			"WEP pasahitzak 5 edo 13 karaktere ditu, edo 10 edo 26 zifra hamaseitar.",
		);
	});

	it("says at once when the name is too long", async () => {
		const { user } = setup();
		await pickType(user, "Wifi");
		await user.type(screen.getByRole("textbox", { name: NAME }), "ñ".repeat(17));

		expect(screen.getByRole("alert")).toHaveTextContent(
			"Izen luzeegia: gehienez 32 byte, eta azentudun letra batek bi hartzen ditu.",
		);
		expect(screen.getByRole("textbox", { name: NAME })).toBeInvalid();
	});

	it("marks a hidden network with the switch, and the code changes", async () => {
		const { user } = setup();
		await typeNetwork(user);
		const before = preview().innerHTML;

		const toggle = screen.getByRole("switch", { name: HIDDEN });
		expect(toggle).not.toBeChecked();
		expect(toggle).toHaveAccessibleDescription(
			"Aktibatu bakarrik zure sarea wifi zerrendan agertzen ez bada.",
		);
		await user.click(toggle);

		expect(toggle).toBeChecked();
		expect(preview().innerHTML).not.toBe(before);
	});
});
