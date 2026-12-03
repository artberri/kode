import { describe, expect, it } from "vitest";

import { encodeWhatsApp } from "../whatsapp";

describe("encodeWhatsApp", () => {
	it("holds a wa.me link with the number in international format, without the plus", () => {
		expect(
			encodeWhatsApp({ type: "whatsapp", country: "ES", number: "600 112 233", message: "" }),
		).toEqual({
			status: "valid",
			encoded: {
				type: "whatsapp",
				payload: "https://wa.me/34600112233",
				number: "+34 600 112 233",
				hasMessage: false,
			},
		});
	});

	it("adds the message percent-encoded, spaces as %20", () => {
		expect(
			encodeWhatsApp({
				type: "whatsapp",
				country: "ES",
				number: "600 112 233",
				message: "Kaixo, Goñi & lagunak?",
			}),
		).toMatchObject({
			encoded: {
				payload: "https://wa.me/34600112233?text=Kaixo%2C%20Go%C3%B1i%20%26%20lagunak%3F",
				hasMessage: true,
			},
		});
	});

	it("leaves out a message of only whitespace", () => {
		expect(
			encodeWhatsApp({
				type: "whatsapp",
				country: "ES",
				number: "600112233",
				message: " \n ",
			}),
		).toMatchObject({ encoded: { payload: "https://wa.me/34600112233", hasMessage: false } });
	});

	it("encodes half an emoji, as a field cut at its limit can leave it", () => {
		const message = `a${String.fromCodePoint(0xd8_3d)}`;
		expect(
			encodeWhatsApp({ type: "whatsapp", country: "ES", number: "600112233", message }),
		).toMatchObject({ encoded: { payload: "https://wa.me/34600112233?text=a%EF%BF%BD" } });
	});

	it("waits for a number, even with a message", () => {
		expect(
			encodeWhatsApp({ type: "whatsapp", country: "ES", number: "", message: "Kaixo" }),
		).toEqual({ status: "empty" });
	});

	it("says why a number is refused", () => {
		expect(
			encodeWhatsApp({ type: "whatsapp", country: "ES", number: "600 11", message: "" }),
		).toEqual({ status: "invalid", problems: [{ field: "number", reason: "too-short" }] });
	});
});
