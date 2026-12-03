import { describe, expect, it } from "vitest";

import { encodeSms } from "../sms";

describe("encodeSms", () => {
	it("holds SMSTO with the number in international format, and a colon after it", () => {
		expect(
			encodeSms({ type: "sms", country: "ES", number: "600 112 233", message: "" }),
		).toEqual({
			status: "valid",
			encoded: {
				type: "sms",
				payload: "SMSTO:+34600112233:",
				number: "+34 600 112 233",
				hasMessage: false,
			},
		});
	});

	it("adds the message as typed, colons included", () => {
		expect(
			encodeSms({
				type: "sms",
				country: "FR",
				number: "06 12 34 56 78",
				message: "Goñi: 19:00 & ados?",
			}),
		).toMatchObject({
			encoded: { payload: "SMSTO:+33612345678:Goñi: 19:00 & ados?", hasMessage: true },
		});
	});

	it("leaves out a message of only whitespace", () => {
		expect(
			encodeSms({ type: "sms", country: "ES", number: "600112233", message: "  " }),
		).toMatchObject({ encoded: { payload: "SMSTO:+34600112233:", hasMessage: false } });
	});

	it("waits for a number, even with a message", () => {
		expect(encodeSms({ type: "sms", country: "ES", number: " ", message: "Kaixo" })).toEqual({
			status: "empty",
		});
	});

	it("says why a number is refused", () => {
		expect(encodeSms({ type: "sms", country: "ES", number: "600 ABC", message: "" })).toEqual({
			status: "invalid",
			problems: [{ field: "number", reason: "characters" }],
		});
	});
});
