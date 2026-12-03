import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../qr-content";
import { encodeContact } from "../contact";

const EMPTY: ContentOf<"contact"> = {
	type: "contact",
	firstName: "",
	lastName: "",
	country: "",
	phone: "",
	email: "",
	organisation: "",
	jobTitle: "",
	website: "",
	street: "",
	town: "",
	postcode: "",
	note: "",
};

function contact(overrides: Partial<ContentOf<"contact">>) {
	return encodeContact({ ...EMPTY, firstName: "Miren", ...overrides });
}

function card(...lines: string[]): string {
	return ["BEGIN:VCARD", "VERSION:3.0", ...lines, "END:VCARD"].join("\r\n");
}

describe("encodeContact", () => {
	it("holds a vCard 3.0 with the name alone, lines ending in CRLF", () => {
		expect(contact({})).toEqual({
			status: "valid",
			encoded: {
				type: "contact",
				payload: card("N:;Miren;;;", "FN:Miren"),
				name: "Miren",
			},
		});
	});

	it("writes every filled field, in order", () => {
		expect(
			contact({
				lastName: "Etxeberria Goñi",
				country: "ES",
				phone: "600 112 233",
				email: "miren@kafetegia.eus",
				organisation: "Kafetegia Elkartea",
				jobTitle: "Arduraduna",
				website: "kafetegia.eus",
				street: "Nagusia kalea 12",
				town: "Azpeitia",
				postcode: "20730",
				note: "Astelehenetan itxita",
			}),
		).toEqual({
			status: "valid",
			encoded: {
				type: "contact",
				payload: card(
					"N:Etxeberria Goñi;Miren;;;",
					"FN:Miren Etxeberria Goñi",
					"TEL;TYPE=CELL:+34600112233",
					"EMAIL:miren@kafetegia.eus",
					"ORG:Kafetegia Elkartea",
					"TITLE:Arduraduna",
					"URL:https://kafetegia.eus/",
					"ADR;TYPE=WORK:;;Nagusia kalea 12;Azpeitia;;20730;",
					"NOTE:Astelehenetan itxita",
				),
				name: "Miren Etxeberria Goñi",
			},
		});
	});

	it("writes the address when only part of it is filled", () => {
		expect(contact({ town: "Azpeitia" })).toMatchObject({
			encoded: { payload: card("N:;Miren;;;", "FN:Miren", "ADR;TYPE=WORK:;;;Azpeitia;;;") },
		});
	});

	it("trims the fields but keeps the note's line breaks, escaped", () => {
		expect(
			contact({ firstName: " Miren ", organisation: "  ", note: "Lehen lerroa\nBigarrena" }),
		).toMatchObject({
			encoded: {
				payload: card("N:;Miren;;;", "FN:Miren", String.raw`NOTE:Lehen lerroa\nBigarrena`),
			},
		});
	});

	it("escapes commas, semicolons and backslashes in every value", () => {
		expect(contact({ lastName: "Goñi, Jr.", organisation: String.raw`A;B\C` })).toMatchObject({
			encoded: {
				payload: card(
					String.raw`N:Goñi\, Jr.;Miren;;;`,
					String.raw`FN:Miren Goñi\, Jr.`,
					String.raw`ORG:A\;B\\C`,
				),
			},
		});
	});

	it("waits for a first name, whatever else is filled", () => {
		expect(contact({ firstName: " ", lastName: "Etxeberria" })).toEqual({ status: "empty" });
	});

	it("refuses a wrong phone, email or website, each with its reason", () => {
		expect(
			contact({ country: "ES", phone: "600", email: "miren@kafetegia", website: "a b.eus" }),
		).toEqual({
			status: "invalid",
			problems: [
				{ field: "number", reason: "too-short" },
				{ field: "email", reason: "address" },
				{ field: "website", reason: "spaces" },
			],
		});
	});

	it("refuses a wrong field even before the first name is typed", () => {
		expect(contact({ firstName: "", email: "miren" })).toEqual({
			status: "invalid",
			problems: [{ field: "email", reason: "address" }],
		});
	});
});
