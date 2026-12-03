import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../domain/qr-content";
import { defaultDesign } from "../../domain/qr-design";
import { FixedMatrixEncoder } from "../../infrastructure/__testing__/fixed-matrix-encoder";
import { designQrCode } from "../design-qr-code";

function wifi(overrides: Partial<ContentOf<"wifi">>): ContentOf<"wifi"> {
	return {
		type: "wifi",
		ssid: "Kafetegia",
		security: "wpa",
		password: "kafea-beti-2026",
		hidden: false,
		...overrides,
	};
}

describe("designQrCode's WiFi", () => {
	it.each([
		{ content: wifi({}), payload: "WIFI:T:WPA;S:Kafetegia;P:kafea-beti-2026;;" },
		{
			content: wifi({ security: "wep", password: "abcde" }),
			payload: "WIFI:T:WEP;S:Kafetegia;P:abcde;;",
		},
		{ content: wifi({ security: "open" }), payload: "WIFI:T:nopass;S:Kafetegia;;" },
		{
			content: wifi({ hidden: true }),
			payload: "WIFI:T:WPA;S:Kafetegia;P:kafea-beti-2026;H:true;;",
		},
		{
			content: wifi({ ssid: 'Goñi; "Etxea"', password: String.raw`a\b,c:d;e` }),
			payload: String.raw`WIFI:T:WPA;S:Goñi\; \"Etxea\";P:a\\b\,c\:d\;e;;`,
		},
	])("encodes a network as WIFI: $payload", ({ content, payload }) => {
		const encoder = new FixedMatrixEncoder();
		const result = designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder });
		expect(result).toMatchObject({ status: "ready", encoded: { type: "wifi", payload } });
		expect(encoder.encoded).toEqual([payload]);
	});

	it.each([
		{ content: wifi({ password: "kafea" }), field: "password", reason: "length" },
		{
			content: wifi({ security: "wep", password: "abcdef" }),
			field: "password",
			reason: "length",
		},
		{ content: wifi({ ssid: "ñ".repeat(17) }), field: "ssid", reason: "too-long" },
	])("refuses $field as $reason, without encoding anything", ({ content, field, reason }) => {
		const encoder = new FixedMatrixEncoder();
		expect(designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder })).toEqual({
			status: "invalid",
			problems: [{ field, reason }],
		});
		expect(encoder.encoded).toEqual([]);
	});

	it("waits for a network name, even with a password", () => {
		const encoder = new FixedMatrixEncoder();
		expect(
			designQrCode(
				{ content: wifi({ ssid: " " }), design: defaultDesign("Eskaneatu") },
				{ encoder },
			),
		).toEqual({ status: "empty" });
	});
});
