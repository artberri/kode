import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../qr-content";
import { encodeWifi } from "../wifi";

function wifi(overrides: Partial<ContentOf<"wifi">>) {
	return encodeWifi({
		type: "wifi",
		ssid: "Kafetegia",
		security: "wpa",
		password: "kafea-beti-2026",
		hidden: false,
		...overrides,
	});
}

const refused = (field: "ssid" | "password", reason: string) => ({
	status: "invalid",
	problems: [{ field, reason }],
});

describe("encodeWifi", () => {
	it("holds WIFI with the security, name and password, ending in ;;", () => {
		expect(wifi({})).toEqual({
			status: "valid",
			encoded: {
				type: "wifi",
				payload: "WIFI:T:WPA;S:Kafetegia;P:kafea-beti-2026;;",
				ssid: "Kafetegia",
				hasPassword: true,
			},
		});
	});

	it("writes nopass and no password for an open network, whatever was typed", () => {
		expect(wifi({ security: "open", password: "x" })).toEqual({
			status: "valid",
			encoded: {
				type: "wifi",
				payload: "WIFI:T:nopass;S:Kafetegia;;",
				ssid: "Kafetegia",
				hasPassword: false,
			},
		});
	});

	it("adds H:true for a hidden network", () => {
		expect(wifi({ security: "open", hidden: true })).toMatchObject({
			encoded: { payload: "WIFI:T:nopass;S:Kafetegia;H:true;;" },
		});
	});

	it.each([
		["\\", "\\\\"],
		[";", "\\;"],
		[",", "\\,"],
		[":", "\\:"],
		['"', '\\"'],
	])("escapes %s with a backslash in the name and the password", (raw, escaped) => {
		expect(wifi({ ssid: `a${raw}b`, password: `kafea-beti${raw}` })).toMatchObject({
			encoded: { payload: `WIFI:T:WPA;S:a${escaped}b;P:kafea-beti${escaped};;` },
		});
	});

	it("keeps the name's spaces and accents as typed", () => {
		expect(wifi({ ssid: " Goñi etxea " })).toMatchObject({
			encoded: {
				payload: "WIFI:T:WPA;S: Goñi etxea ;P:kafea-beti-2026;;",
				ssid: " Goñi etxea ",
			},
		});
	});

	it("waits for a name", () => {
		expect(wifi({ ssid: "  " })).toEqual({ status: "empty" });
	});

	it("takes a name of up to 32 bytes, not characters", () => {
		expect(wifi({ ssid: "a".repeat(32) })).toMatchObject({ status: "valid" });
		expect(wifi({ ssid: "ñ".repeat(16) })).toMatchObject({ status: "valid" });
		expect(wifi({ ssid: "a".repeat(33) })).toEqual(refused("ssid", "too-long"));
		expect(wifi({ ssid: `${"ñ".repeat(16)}a` })).toEqual(refused("ssid", "too-long"));
	});

	it.each([
		"kafea-be",
		"a".repeat(63),
		"0123456789abcdefABCDEF0123456789abcdef0123456789abcdef0123456789",
		"pasahitz-ñ€",
	])("takes %s as a WPA password", (password) => {
		expect(wifi({ password })).toMatchObject({ status: "valid" });
	});

	it.each(["", "kafea-b", "x".repeat(64), "g".repeat(64), "a".repeat(65)])(
		"refuses %j as a WPA password",
		(password) => {
			expect(wifi({ password })).toEqual(refused("password", "length"));
		},
	);

	it.each(["abcde", "a".repeat(13), "0123456789", "0123456789abcdefABCDEF0123"])(
		"takes %s as a WEP password",
		(password) => {
			expect(wifi({ security: "wep", password })).toMatchObject({ status: "valid" });
		},
	);

	it.each(["", "abcd", "abcdef", "x".repeat(10), "a".repeat(12), "g".repeat(26), "a".repeat(27)])(
		"refuses %j as a WEP password",
		(password) => {
			expect(wifi({ security: "wep", password })).toEqual(refused("password", "length"));
		},
	);
});
