import { describe, expect, it } from "vitest";

import { defaultDesign } from "../../domain/qr-design";
import { FixedMatrixEncoder } from "../../infrastructure/__testing__/fixed-matrix-encoder";
import { designQrCode } from "../design-qr-code";

/** The types that write to someone: WhatsApp, SMSa and E-maila. */
describe("designQrCode's messaging types", () => {
	it.each([
		{ message: "", payload: "https://wa.me/34600112233" },
		{
			message: "Kaixo! Mahai bat nahi nuke, Goñi & lagunentzat.",
			payload:
				"https://wa.me/34600112233?text=Kaixo!%20Mahai%20bat%20nahi%20nuke%2C%20Go%C3%B1i%20%26%20lagunentzat.",
		},
	])("encodes a WhatsApp chat as a wa.me link: $payload", ({ message, payload }) => {
		const encoder = new FixedMatrixEncoder();
		const result = designQrCode(
			{
				content: { type: "whatsapp", country: "ES", number: "600 112 233", message },
				design: defaultDesign("Eskaneatu"),
			},
			{ encoder },
		);
		expect(result).toMatchObject({
			status: "ready",
			encoded: { type: "whatsapp", payload, number: "+34 600 112 233" },
		});
		expect(encoder.encoded).toEqual([payload]);
	});

	it("refuses a WhatsApp message whose encoded link is over 1000 bytes", () => {
		const encoder = new FixedMatrixEncoder();
		// 300 euro signs, nine bytes each once percent-encoded, after 31 bytes of link.
		const message = "€".repeat(300);
		expect(
			designQrCode(
				{
					content: { type: "whatsapp", country: "ES", number: "600 112 233", message },
					design: defaultDesign("Eskaneatu"),
				},
				{ encoder },
			),
		).toEqual({
			status: "invalid",
			problems: [{ field: "payload", reason: "too-long", excessBytes: 1731 }],
		});
		expect(encoder.encoded).toEqual([]);
	});

	it.each([
		{ message: "", payload: "SMSTO:+34600112233:" },
		{
			message: "Kaixo! Txanda bat nahi nuke, Goñi & lagunentzat.",
			payload: "SMSTO:+34600112233:Kaixo! Txanda bat nahi nuke, Goñi & lagunentzat.",
		},
	])("encodes an SMS as SMSTO: $payload", ({ message, payload }) => {
		const encoder = new FixedMatrixEncoder();
		const result = designQrCode(
			{
				content: { type: "sms", country: "ES", number: "600 112 233", message },
				design: defaultDesign("Eskaneatu"),
			},
			{ encoder },
		);
		expect(result).toMatchObject({
			status: "ready",
			encoded: { type: "sms", payload, number: "+34 600 112 233" },
		});
		expect(encoder.encoded).toEqual([payload]);
	});

	it.each([
		{ subject: "", message: "", payload: "mailto:kaixo@kode.eus" },
		{
			subject: "Galdera bat",
			message: "Kaixo! Goñi & lagunak?",
			payload:
				"mailto:kaixo@kode.eus?subject=Galdera%20bat&body=Kaixo!%20Go%C3%B1i%20%26%20lagunak%3F",
		},
	])("encodes an email as a mailto link: $payload", ({ subject, message, payload }) => {
		const encoder = new FixedMatrixEncoder();
		const result = designQrCode(
			{
				content: { type: "email", to: " kaixo@kode.eus ", subject, message },
				design: defaultDesign("Eskaneatu"),
			},
			{ encoder },
		);
		expect(result).toMatchObject({
			status: "ready",
			encoded: { type: "email", payload, to: "kaixo@kode.eus" },
		});
		expect(encoder.encoded).toEqual([payload]);
	});

	it("refuses an email to an address that isn't one, without encoding anything", () => {
		const encoder = new FixedMatrixEncoder();
		expect(
			designQrCode(
				{
					content: { type: "email", to: "kaixo@kode", subject: "Gaia", message: "" },
					design: defaultDesign("Eskaneatu"),
				},
				{ encoder },
			),
		).toEqual({ status: "invalid", problems: [{ field: "to", reason: "address" }] });
		expect(encoder.encoded).toEqual([]);
	});
});
