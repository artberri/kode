import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../domain/qr-content";
import { defaultDesign } from "../../domain/qr-design";
import { FixedMatrixEncoder } from "../../infrastructure/__testing__/fixed-matrix-encoder";
import { designQrCode } from "../design-qr-code";

function contact(overrides: Partial<ContentOf<"contact">>): ContentOf<"contact"> {
	return {
		type: "contact",
		firstName: "Miren",
		lastName: "",
		country: "ES",
		phone: "",
		email: "",
		organisation: "",
		jobTitle: "",
		website: "",
		street: "",
		town: "",
		postcode: "",
		note: "",
		...overrides,
	};
}

function card(...lines: string[]): string {
	return ["BEGIN:VCARD", "VERSION:3.0", ...lines, "END:VCARD"].join("\r\n");
}

describe("designQrCode's Kontaktua", () => {
	it.each([
		{ name: "the name alone", content: contact({}), payload: card("N:;Miren;;;", "FN:Miren") },
		{
			name: "a full card",
			content: contact({
				lastName: "Etxeberria Goñi",
				phone: "+34 600 112 233",
				email: "miren@kafetegia.eus",
				organisation: "Kafetegia Elkartea",
				jobTitle: "Arduraduna",
				website: "https://kafetegia.eus/menua",
				street: "Nagusia kalea 12",
				town: "Azpeitia",
				postcode: "20730",
				note: "Goizez; arratsaldez, ez",
			}),
			payload: card(
				"N:Etxeberria Goñi;Miren;;;",
				"FN:Miren Etxeberria Goñi",
				"TEL;TYPE=CELL:+34600112233",
				"EMAIL:miren@kafetegia.eus",
				"ORG:Kafetegia Elkartea",
				"TITLE:Arduraduna",
				"URL:https://kafetegia.eus/menua",
				"ADR;TYPE=WORK:;;Nagusia kalea 12;Azpeitia;;20730;",
				String.raw`NOTE:Goizez\; arratsaldez\, ez`,
			),
		},
	])("encodes $name as a vCard", ({ content, payload }) => {
		const encoder = new FixedMatrixEncoder();
		const result = designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder });
		expect(result).toMatchObject({ status: "ready", encoded: { type: "contact", payload } });
		expect(encoder.encoded).toEqual([payload]);
	});

	it.each([
		{ content: contact({ phone: "60011" }), field: "number", reason: "too-short" },
		{ content: contact({ phone: "600 11a" }), field: "number", reason: "characters" },
		{ content: contact({ email: "miren@kafetegia" }), field: "email", reason: "address" },
		{
			content: contact({ website: "ftp://kafetegia.eus" }),
			field: "website",
			reason: "scheme",
		},
	])(
		"refuses a card whose $field is wrong, as $reason, without encoding anything",
		({ content, field, reason }) => {
			const encoder = new FixedMatrixEncoder();
			expect(
				designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder }),
			).toEqual({
				status: "invalid",
				problems: [{ field, reason }],
			});
			expect(encoder.encoded).toEqual([]);
		},
	);

	it("waits for a first name", () => {
		const encoder = new FixedMatrixEncoder();
		expect(
			designQrCode(
				{
					content: contact({ firstName: "", lastName: "Etxeberria" }),
					design: defaultDesign("Eskaneatu"),
				},
				{ encoder },
			),
		).toEqual({ status: "empty" });
	});
});
