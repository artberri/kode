import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { downloadButton, pickType, preview, setup } from "../__testing__/qr-generator.harness";

const NETWORK = "Sare soziala";
const USERNAME = "Erabiltzaile-izena";
const SERVER = "Zerbitzaria";

function scanLine(): HTMLElement | null {
	return screen.queryByText("Eskaneatzean:")?.closest("p") ?? null;
}

describe("QrGenerator's Sare sozialak", () => {
	it("offers each network with its icon, Instagram first and checked", async () => {
		const { user } = setup();
		await pickType(user, "Sare sozialak");

		const networks = screen.getByRole("group", { name: NETWORK });
		expect(networks).toHaveAccessibleDescription(
			"Mastodon aukeratzean, zerbitzaria ere eskatuko dugu (adibidez, mastodon.eus).",
		);
		const radios = within(networks).getAllByRole("radio");
		expect(radios.map((radio) => radio.getAttribute("value"))).toEqual([
			"instagram",
			"tiktok",
			"youtube",
			"x",
			"facebook",
			"linkedin",
			"mastodon",
			"bluesky",
			"telegram",
			"twitch",
		]);
		for (const radio of radios) {
			expect(radio.closest("label")?.querySelector("svg")).toHaveAttribute(
				"stroke-width",
				"2",
			);
		}
		expect(within(networks).getByRole("radio", { name: "Instagram" })).toBeChecked();
		expect(screen.queryByRole("textbox", { name: SERVER })).not.toBeInTheDocument();
	});

	it("turns the username into the profile link, and says it in full", async () => {
		const { user } = setup();
		await pickType(user, "Sare sozialak");
		const username = screen.getByRole("textbox", { name: USERNAME });
		expect(screen.getByText("instagram.com/")).toBeVisible();
		expect(username).toHaveAccessibleDescription("Profilaren esteka ere itsats dezakezu.");

		await user.type(username, "@kode.eus");

		expect(username).toHaveAccessibleDescription(
			"Zure QRak profil hau irekiko du: https://instagram.com/kode.eus",
		);
		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: kode.eus Instagram profila",
		);
		expect(scanLine()).toHaveTextContent("Eskaneatzean: zure Instagram profila irekiko du.");
		expect(downloadButton()).toBeEnabled();
	});

	it("moves the prefix chip and the link with the network", async () => {
		const { user } = setup();
		await pickType(user, "Sare sozialak");
		await user.type(screen.getByRole("textbox", { name: USERNAME }), "kode.eus");
		await user.click(screen.getByRole("radio", { name: "TikTok" }));

		expect(screen.getByText("tiktok.com/@")).toBeVisible();
		expect(screen.queryByText("instagram.com/")).not.toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: USERNAME })).toHaveAccessibleDescription(
			"Zure QRak profil hau irekiko du: https://tiktok.com/@kode.eus",
		);
	});

	it("asks Mastodon for its server, and splits a whole address into both fields", async () => {
		const { user } = setup();
		await pickType(user, "Sare sozialak");
		await user.click(screen.getByRole("radio", { name: "Mastodon" }));

		const username = screen.getByRole("textbox", { name: USERNAME });
		const server = screen.getByRole("textbox", { name: SERVER });
		await user.type(username, "@izena@mastodon.eus");
		await user.tab();

		expect(username).toHaveValue("izena");
		expect(server).toHaveValue("mastodon.eus");
		expect(username).toHaveAccessibleDescription(
			"Zure QRak profil hau irekiko du: https://mastodon.eus/@izena",
		);
		expect(scanLine()).toHaveTextContent("Eskaneatzean: zure Mastodon profila irekiko du.");
	});

	it("waits until the username is left to refuse it, with an example", async () => {
		const { user } = setup();
		await pickType(user, "Sare sozialak");
		await user.type(screen.getByRole("textbox", { name: USERNAME }), "kode eus");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();

		await user.tab();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Erabiltzaile-izen hori ez da baliozkoa: idatzi hutsunerik eta ikur berezirik gabe. Adibidez: kode.eus",
		);
		expect(
			screen.getByRole("img", {
				name: "QR kodearen aurrebista, erabiltzaile-izen baten zain",
			}),
		).toBeVisible();
	});

	it("refuses a wrong Mastodon server once it is left", async () => {
		const { user } = setup();
		await pickType(user, "Sare sozialak");
		await user.click(screen.getByRole("radio", { name: "Mastodon" }));
		await user.type(screen.getByRole("textbox", { name: USERNAME }), "izena");
		await user.type(screen.getByRole("textbox", { name: SERVER }), "mastodon");
		await user.tab();

		expect(screen.getByRole("alert")).toHaveTextContent(
			"Zerbitzari hori ez da baliozkoa. Adibidez: mastodon.eus",
		);
	});
});
