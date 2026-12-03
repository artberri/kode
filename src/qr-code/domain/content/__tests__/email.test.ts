import { describe, expect, it } from "vitest";

import { encodeEmail } from "../email";

function email(to: string, subject = "", message = "") {
	return encodeEmail({ type: "email", to, subject, message });
}

describe("encodeEmail", () => {
	it("holds mailto with the address alone when there is no subject or message", () => {
		expect(email("kaixo@kode.eus")).toEqual({
			status: "valid",
			encoded: {
				type: "email",
				payload: "mailto:kaixo@kode.eus",
				to: "kaixo@kode.eus",
				hasMessage: false,
			},
		});
	});

	it("percent-encodes spaces as %20, never +", () => {
		expect(email("kaixo@kode.eus", "Galdera bat", "Bai ala ez")).toMatchObject({
			encoded: {
				payload: "mailto:kaixo@kode.eus?subject=Galdera%20bat&body=Bai%20ala%20ez",
				hasMessage: true,
			},
		});
	});

	it('escapes "&", "?", "=" and "#" in the subject and body, and keeps accents as UTF-8', () => {
		expect(email("kaixo@kode.eus", "Goñi & ?", "a=b #1")).toMatchObject({
			encoded: {
				payload: "mailto:kaixo@kode.eus?subject=Go%C3%B1i%20%26%20%3F&body=a%3Db%20%231",
			},
		});
	});

	it("keeps line breaks in the body as CRLF", () => {
		expect(email("kaixo@kode.eus", "", "Kaixo\nAgur")).toMatchObject({
			encoded: { payload: "mailto:kaixo@kode.eus?body=Kaixo%0D%0AAgur" },
		});
	});

	it("leaves out a subject or message of only whitespace, with no empty parameter", () => {
		expect(email("kaixo@kode.eus", "  ", "Kaixo")).toMatchObject({
			encoded: { payload: "mailto:kaixo@kode.eus?body=Kaixo", hasMessage: true },
		});
		expect(email("kaixo@kode.eus", "Gaia", " ")).toMatchObject({
			encoded: { payload: "mailto:kaixo@kode.eus?subject=Gaia", hasMessage: false },
		});
	});

	it("trims the address, and keeps a + in it as it is", () => {
		expect(email("  izena+qr@kode.eus ")).toMatchObject({
			encoded: { payload: "mailto:izena+qr@kode.eus", to: "izena+qr@kode.eus" },
		});
	});

	it("percent-encodes what the address may hold that a mailto may not", () => {
		expect(email("a%b?c@kode.eus")).toMatchObject({
			encoded: { payload: "mailto:a%25b%3Fc@kode.eus", to: "a%b?c@kode.eus" },
		});
	});

	it("waits for an address, even with a subject and message", () => {
		expect(email(" ", "Gaia", "Kaixo")).toEqual({ status: "empty" });
	});

	it.each([
		"kaixo",
		"kaixo@",
		"@kode.eus",
		"kaixo@kode",
		"kaixo@kode.e",
		"kai xo@kode.eus",
		"a@b@kode.eus",
		"kaixo@kode..eus",
		"kaixo@.kode.eus",
		"ana,jon@kode.eus",
		"kaixo@kode,eus",
	])("refuses %s as an address", (to) => {
		expect(email(to)).toEqual({
			status: "invalid",
			problems: [{ field: "to", reason: "address" }],
		});
	});
});
