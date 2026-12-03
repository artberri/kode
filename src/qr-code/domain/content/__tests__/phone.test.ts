import { describe, expect, it } from "vitest";

import { encodePhone } from "../phone";

describe("encodePhone", () => {
	it("holds a tel: link with the number in international format", () => {
		expect(encodePhone({ type: "phone", country: "FR", number: "06 12 34 56 78" })).toEqual({
			status: "valid",
			encoded: { type: "phone", payload: "tel:+33612345678", number: "+33 612 345 678" },
		});
	});

	it("takes the country from a pasted prefix", () => {
		expect(
			encodePhone({ type: "phone", country: "ES", number: "+33 6 12 34 56 78" }),
		).toMatchObject({ encoded: { payload: "tel:+33612345678" } });
	});

	it("waits for a number", () => {
		expect(encodePhone({ type: "phone", country: "ES", number: " " })).toEqual({
			status: "empty",
		});
	});

	it("says why a number is refused", () => {
		expect(encodePhone({ type: "phone", country: "ES", number: "600 ABC" })).toEqual({
			status: "invalid",
			problems: [{ field: "number", reason: "characters" }],
		});
	});
});
