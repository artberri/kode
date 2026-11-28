import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	downloadButton,
	MESSAGE_FIELD,
	pickType,
	preview,
	setup,
	WHATSAPP_FIELD,
} from "./qr-generator.harness";

function field(name: string): HTMLElement {
	return screen.getByRole("textbox", { name });
}

function scanLine(): HTMLElement | null {
	return screen.queryByText("Eskaneatzean:")?.closest("p") ?? null;
}

describe("QrGenerator's WhatsApp", () => {
	beforeEach(() => {
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["eu"]);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("opens a chat with the number, and says so", async () => {
		const { user } = setup();
		await pickType(user, "WhatsApp");

		await user.type(field(WHATSAPP_FIELD), "600 112 233");

		expect(field(WHATSAPP_FIELD)).toHaveAccessibleDescription(
			"WhatsApp-en txata irekiko du zenbaki honekin: +34 600 112 233",
		);
		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: +34 600 112 233 zenbakiari WhatsApp bidez idazteko",
		);
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: WhatsApp-en txata irekiko du +34 600 112 233 zenbakiarekin.",
		);
		expect(downloadButton()).toBeEnabled();
	});

	it("writes an optional message in the chat, up to 300 characters", async () => {
		const { user } = setup();
		await pickType(user, "WhatsApp");
		await user.type(field(WHATSAPP_FIELD), "600 112 233");

		expect(field(MESSAGE_FIELD)).toHaveAccessibleDescription(
			"Mezua idatzita agertuko da; bidali aurretik alda daiteke.",
		);
		await user.click(field(MESSAGE_FIELD));
		await user.paste("a".repeat(301));

		expect(field(MESSAGE_FIELD)).toHaveValue("a".repeat(300));
		expect(screen.getByText("300/300")).toBeVisible();
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: WhatsApp-en txata irekiko du +34 600 112 233 zenbakiarekin, mezua idatzita.",
		);
	});

	it("says how much to cut from a message whose code would be too long", async () => {
		const { user } = setup();
		await pickType(user, "WhatsApp");
		await user.type(field(WHATSAPP_FIELD), "600 112 233");

		// 300 euro signs, nine bytes each once percent-encoded.
		await user.click(field(MESSAGE_FIELD));
		await user.paste("€".repeat(300));

		expect(screen.getByRole("alert")).toHaveTextContent(
			"Mezu luzeegia QR baterako: kendu 1731 karaktere.",
		);
		expect(field(MESSAGE_FIELD)).toBeInvalid();
		expect(field(WHATSAPP_FIELD)).toBeValid();
		expect(downloadButton()).toBeDisabled();
	});

	it("waits until the field is left to say a number is too short", async () => {
		const { user } = setup();
		await pickType(user, "WhatsApp");

		await user.type(field(WHATSAPP_FIELD), "600 11");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();

		await user.tab();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Zenbaki laburregia da. Adibidez: 600 112 233",
		);
		expect(
			screen.getByRole("img", {
				name: "QR kodearen aurrebista, WhatsApp zenbaki baten zain",
			}),
		).toBeVisible();
	});
});
