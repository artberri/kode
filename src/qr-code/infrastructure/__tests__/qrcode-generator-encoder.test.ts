import { describe, expect, it } from "vitest";

import { QrcodeGeneratorEncoder } from "../qrcode-generator-encoder";

const SIX = "HTTPS://KODE.EUS/Q/ABC234";
const THIRTY = `HTTPS://KODE.EUS/Q/${"ABCDEF-GHJKMN-PQRSTU-VWXYZ2-3456".slice(0, 30)}`;

describe("QrcodeGeneratorEncoder modes", () => {
	const encoder = new QrcodeGeneratorEncoder();

	it("writes a short link's address in alphanumeric mode, in a smaller code than byte mode", () => {
		expect(encoder.encode(SIX, "alphanumeric")).toHaveLength(25);
		expect(encoder.encode(SIX, "byte")).toHaveLength(29);
	});

	it("does the same for a 30-character code with hyphens", () => {
		expect(THIRTY).toHaveLength(49);
		expect(encoder.encode(THIRTY, "alphanumeric")).toHaveLength(33);
		expect(encoder.encode(THIRTY, "byte")).toHaveLength(37);
	});

	it("writes in byte mode by default", () => {
		expect(encoder.encode(SIX)).toEqual(encoder.encode(SIX, "byte"));
	});
});
