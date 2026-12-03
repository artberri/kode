import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
	COUNTRY,
	downloadButton,
	PHONE_FIELD,
	pickType,
	preview,
	setup,
} from "../__testing__/qr-generator.harness";

/** The browser's languages, as `navigator.languages` gives them. */
function browserLanguages(languages: readonly string[]) {
	vi.spyOn(navigator, "languages", "get").mockReturnValue([...languages]);
}

function phoneField(): HTMLElement {
	return screen.getByRole("textbox", { name: PHONE_FIELD });
}

describe("QrGenerator's Telefonoa", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("starts the country chip on the browser's country, and says where it came from", async () => {
		browserLanguages(["fr-FR", "eu"]);
		const { user } = setup();

		await pickType(user, "Telefonoa");

		expect(screen.getByRole("combobox", { name: COUNTRY })).toHaveValue("FR");
		expect(screen.getByText("FR +33")).toBeVisible();
		expect(phoneField()).toHaveAccessibleDescription(
			"Herrialdea zure nabigatzailearen hizkuntzatik hartu dugu; alda dezakezu.",
		);
	});

	it("lists every country by its Basque name, the default first", async () => {
		browserLanguages(["eu"]);
		const { user } = setup();

		await pickType(user, "Telefonoa");

		const names = screen.getAllByRole("option").map((option) => option.textContent);
		expect(names[0]).toBe("Espainia (+34)");
		expect(names).toContain("Frantzia (+33)");
		const rest = names.slice(1);
		expect(rest).toEqual(rest.toSorted(new Intl.Collator("eu").compare));
	});

	it("calls the number in international format, and follows the chosen country", async () => {
		browserLanguages(["eu"]);
		const { user } = setup();
		await pickType(user, "Telefonoa");

		await user.type(phoneField(), "600 112 233");

		expect(phoneField()).toHaveAccessibleDescription(
			"Zenbaki honetara deituko du: +34 600 112 233",
		);
		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: +34 600 112 233 zenbakira deitzeko",
		);
		expect(screen.getByText("Eskaneatzean:").closest("p")).toHaveTextContent(
			"Eskaneatzean: +34 600 112 233 zenbakira deitzea proposatuko du.",
		);
		expect(downloadButton()).toBeEnabled();

		await user.selectOptions(screen.getByRole("combobox", { name: COUNTRY }), "FR");
		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: +33 600 112 233 zenbakira deitzeko",
		);
	});

	it("takes the country from a pasted international number", async () => {
		browserLanguages(["eu"]);
		const { user } = setup();
		await pickType(user, "Telefonoa");

		await user.click(phoneField());
		await user.paste("+33 6 12 34 56 78");

		expect(screen.getByRole("combobox", { name: COUNTRY })).toHaveValue("FR");
		expect(phoneField()).toHaveValue("6 12 34 56 78");
		expect(preview()).toHaveAccessibleName(
			"QR kodearen aurrebista: +33 612 345 678 zenbakira deitzeko",
		);
	});

	it("waits until the field is left to say a number is too short", async () => {
		browserLanguages(["eu"]);
		const { user } = setup();
		await pickType(user, "Telefonoa");

		await user.type(phoneField(), "600 11");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		expect(phoneField()).toHaveAccessibleDescription("Adibidez: 600 112 233");

		await user.tab();
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Zenbaki laburregia da. Adibidez: 600 112 233",
		);
		expect(phoneField()).toBeInvalid();
		expect(
			screen.getByRole("img", {
				name: "QR kodearen aurrebista, telefono-zenbaki baten zain",
			}),
		).toBeVisible();
		expect(downloadButton()).toBeDisabled();
	});

	it("refuses letters at once, with an example", async () => {
		browserLanguages(["eu"]);
		const { user } = setup();
		await pickType(user, "Telefonoa");

		await user.type(phoneField(), "600 ABC");

		expect(screen.getByRole("alert")).toHaveTextContent(
			"Zenbakiak eta + bakarrik. Adibidez: 600 112 233",
		);
	});

	it("says the 15-digit limit counts the calling code", async () => {
		browserLanguages(["eu"]);
		const { user } = setup();
		await pickType(user, "Telefonoa");

		await user.type(phoneField(), "12345678901234");

		expect(screen.getByRole("alert")).toHaveTextContent(
			"Zenbaki luzeegia da: gehienez 15 zifra, aurrezenbakia barne.",
		);
	});
});
