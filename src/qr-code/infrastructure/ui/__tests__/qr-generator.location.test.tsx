import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { downloadButton, pickType, preview, setup } from "../__testing__/qr-generator.harness";

const ADDRESS = "Helbidea";
const LATITUDE = "Latitudea";
const LONGITUDE = "Longitudea";
const TRY_LINK = "Probatu esteka nabigatzailean";

function scanLine(): HTMLElement | null {
	return screen.queryByText("Eskaneatzean:")?.closest("p") ?? null;
}

describe("QrGenerator's Kokapena", () => {
	it("opens an address in Google Maps by default", async () => {
		const { user } = setup();
		await pickType(user, "Kokapena");

		expect(screen.getByRole("radio", { name: "Helbidea" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "Google Maps" })).toBeChecked();
		expect(
			screen.getByRole("group", { name: "Zein mapatan ireki" }),
		).toHaveAccessibleDescription(
			"Google Maps-ek mugikor gehienetan mapen aplikazioa irekitzen du.",
		);
		const address = screen.getByRole("textbox", { name: ADDRESS });
		expect(address).toHaveAccessibleDescription(
			"Mapan bilatuko den bezala: lekua, kalea, herria.",
		);
		expect(screen.queryByRole("link", { name: TRY_LINK })).not.toBeInTheDocument();

		await user.type(address, "Kultur Etxea, Azpeitia");

		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: mapa, Kultur Etxea, Azpeitia",
		);
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: mapa irekiko du helbide honetan: Kultur Etxea, Azpeitia.",
		);
		expect(downloadButton()).toBeEnabled();
	});

	it("tries the encoded link in a new tab, without giving it the page", async () => {
		const { user } = setup();
		await pickType(user, "Kokapena");
		await user.type(screen.getByRole("textbox", { name: ADDRESS }), "Azpeitia");

		const link = screen.getByRole("link", { name: TRY_LINK });
		expect(link).toHaveAttribute(
			"href",
			"https://www.google.com/maps/search/?api=1&query=Azpeitia",
		);
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");

		await user.click(screen.getByRole("radio", { name: "OpenStreetMap" }));
		expect(link).toHaveAttribute("href", "https://www.openstreetmap.org/search?query=Azpeitia");
	});

	it("switches to Latitudea and Longitudea for coordinates, with a decimal comma", async () => {
		const { user } = setup();
		await pickType(user, "Kokapena");
		await user.click(screen.getByRole("radio", { name: "Koordenatuak" }));

		expect(screen.queryByRole("textbox", { name: ADDRESS })).not.toBeInTheDocument();
		await user.type(screen.getByRole("textbox", { name: LATITUDE }), "43,1849");
		await user.type(screen.getByRole("textbox", { name: LONGITUDE }), "-2,2567");

		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: mapa irekiko du koordenatu hauetan: 43.1849, -2.2567.",
		);
		expect(screen.getByRole("link", { name: TRY_LINK })).toHaveAttribute(
			"href",
			"https://www.google.com/maps/search/?api=1&query=43.1849%2C-2.2567",
		);
	});

	it("waits until a coordinate is left to say it is out of range", async () => {
		const { user } = setup();
		await pickType(user, "Kokapena");
		await user.click(screen.getByRole("radio", { name: "Koordenatuak" }));
		await user.type(screen.getByRole("textbox", { name: LATITUDE }), "95");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();

		await user.tab();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Latitudeak -90 eta 90 artean egon behar du. Adibidez: 43,1849",
		);
		expect(screen.getByRole("textbox", { name: LATITUDE })).toBeInvalid();

		await user.type(screen.getByRole("textbox", { name: LONGITUDE }), "200");
		await user.tab();
		expect(screen.getAllByRole("alert").at(-1)).toHaveTextContent(
			"Longitudeak -180 eta 180 artean egon behar du. Adibidez: -2,2567",
		);
		expect(
			screen.getByRole("img", { name: "QR kodearen aurrebista, leku baten zain" }),
		).toBeVisible();
	});

	it("keeps the address while on coordinates, and brings it back", async () => {
		const { user } = setup();
		await pickType(user, "Kokapena");
		await user.type(screen.getByRole("textbox", { name: ADDRESS }), "Azpeitia");
		await user.click(screen.getByRole("radio", { name: "Koordenatuak" }));
		await user.click(screen.getByRole("radio", { name: "Helbidea" }));

		expect(screen.getByRole("textbox", { name: ADDRESS })).toHaveValue("Azpeitia");
	});
});
