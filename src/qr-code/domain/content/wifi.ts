import type { ContentEncoding, ContentOf, WifiSecurity } from "../qr-content";

/** The most a network name may hold, in UTF-8 bytes, as 802.11 sets. */
const MAX_SSID_BYTES = 32;

const UTF8 = new TextEncoder();

const HEX = /^[\da-f]+$/iu;

/** The characters WIFI: gives a meaning to, escaped with a backslash in the name and password. */
const SPECIAL = /[\\;,:"]/gu;

/** How a password fits each secured network: a passphrase of so many characters, or a hex key. */
const PASSWORD_RULES: Readonly<
	Record<
		Exclude<WifiSecurity, "open">,
		{ readonly characters: (length: number) => boolean; readonly hexDigits: readonly number[] }
	>
> = {
	wpa: { characters: (length) => length >= 8 && length <= 63, hexDigits: [64] },
	wep: { characters: (length) => length === 5 || length === 13, hexDigits: [10, 26] },
};

const SECURITY_CODES: Readonly<Record<WifiSecurity, string>> = {
	wpa: "WPA",
	wep: "WEP",
	open: "nopass",
};

function fitsSecurity(security: Exclude<WifiSecurity, "open">, password: string): boolean {
	const rule = PASSWORD_RULES[security];
	// UTF-16 units, as the field counts them; a passphrase is ASCII on most routers anyway.
	const { length } = password;
	return rule.characters(length) || (HEX.test(password) && rule.hexDigits.includes(length));
}

function escape(value: string): string {
	return value.replaceAll(SPECIAL, (special) => `\\${special}`);
}

/**
 * A network to join, as `WIFI:T:<WPA|WEP|nopass>;S:<name>;P:<password>;`, with `H:true;` for a
 * hidden one, ending in `;;`. The name and password keep their spaces, and an open network
 * holds no password.
 */
export function encodeWifi({
	ssid,
	security,
	password,
	hidden,
}: ContentOf<"wifi">): ContentEncoding {
	if (ssid.trim() === "") {
		return { status: "empty" };
	}
	if (UTF8.encode(ssid).length > MAX_SSID_BYTES) {
		return { status: "invalid", problems: [{ field: "ssid", reason: "too-long" }] };
	}
	if (security !== "open" && !fitsSecurity(security, password)) {
		return { status: "invalid", problems: [{ field: "password", reason: "length" }] };
	}
	const fields = [
		`T:${SECURITY_CODES[security]}`,
		`S:${escape(ssid)}`,
		...(security === "open" ? [] : [`P:${escape(password)}`]),
		...(hidden ? ["H:true"] : []),
	];
	return {
		status: "valid",
		encoded: {
			type: "wifi",
			payload: `WIFI:${fields.map((field) => `${field};`).join("")};`,
			ssid,
			hasPassword: security !== "open",
		},
	};
}
