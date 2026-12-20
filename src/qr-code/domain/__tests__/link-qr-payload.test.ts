import { describe, expect, it } from "vitest";

import { linkQrPayload } from "../link-qr-payload";

/** The characters QR's alphanumeric mode can hold. */
const ALPHANUMERIC = /^[0-9A-Z $%*+\-./:]*$/u;

describe("linkQrPayload", () => {
	it("holds the production address with the code in uppercase", () => {
		expect(linkQrPayload("abc234")).toBe("HTTPS://KODE.EUS/Q/ABC234");
	});

	it("keeps the hyphens of a code", () => {
		expect(linkQrPayload("a-b-c2")).toBe("HTTPS://KODE.EUS/Q/A-B-C2");
	});

	it.each(["abc2", "a2b3c4-d5e6f7-g8h9j2-k3m4n5-p6q7"])(
		"stays in the alphanumeric set for %s",
		(code) => {
			expect(linkQrPayload(code)).toMatch(ALPHANUMERIC);
		},
	);

	it("stays in the alphanumeric set for every character a code can have", () => {
		expect(linkQrPayload("abcdefghijklmnopqrstuvwxyz0123456789-")).toMatch(ALPHANUMERIC);
	});
});
