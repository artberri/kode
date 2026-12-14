/** Lowercase letters and digits without lookalikes (no 0, 1, i, l or o). */
export const SHORT_LINK_CODE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

const RANDOM_LENGTH = 6;
const MIN_LENGTH = 4;
const MAX_LENGTH = 30;

/** The last value below 2³² that ends a full run of the alphabet: past it, some characters would come up more often. */
const LIMIT = 2 ** 32 - (2 ** 32 % SHORT_LINK_CODE_ALPHABET.length);

/** The codes KODE keeps for itself, in lowercase. */
export const RESERVED_CODES: readonly string[] = [
	"kode",
	"kodeeus",
	"admin",
	"api",
	"app",
	"www",
	"salatu",
	"laguntza",
	"help",
	"login",
	"sartu",
	"esteka-etenda",
	"esteka-blokeatuta",
	// The dashboard's new-link form is at /laburdurak/berria, beside each link's /laburdurak/<code>.
	"berria",
];

export type ShortLinkCode = string & { readonly __brand: "ShortLinkCode" };

export type ShortLinkCodeResult =
	| { status: "valid"; code: ShortLinkCode }
	| {
			status: "invalid";
			reason: "too-short" | "too-long" | "invalid-characters" | "bad-hyphen" | "reserved";
	  };

/**
 * A code read back from where it was kept, which was checked when it was issued. Its rules aren't
 * checked again: a code reserved since then still names the link that holds it.
 */
export function storedShortLinkCode(stored: string): ShortLinkCode {
	return brand(stored);
}

/** The one place a string becomes a code: callers have checked its rules or drawn it from the alphabet. */
function brand(code: string): ShortLinkCode {
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the brand marks what passed the checks
	return code as ShortLinkCode;
}

/**
 * A random code of 6 characters, from a source of random 32-bit unsigned integers. A value past
 * the last full run of the alphabet is drawn again rather than folded in, so every character is
 * equally likely.
 */
export function drawShortLinkCode(randomUint32: () => number): ShortLinkCode {
	let code = "";
	while (code.length < RANDOM_LENGTH) {
		const value = randomUint32();
		if (value < LIMIT) {
			code += SHORT_LINK_CODE_ALPHABET.charAt(value % SHORT_LINK_CODE_ALPHABET.length);
		}
	}
	return brand(code);
}

/** Checks a code someone chose: trimmed and lowercased, then 4 to 30 of `a-z`, `0-9` and `-`. */
export function parseShortLinkCode(input: string): ShortLinkCodeResult {
	const code = input.trim().toLowerCase();
	if (RESERVED_CODES.includes(code)) {
		return { status: "invalid", reason: "reserved" };
	}
	if (code.length < MIN_LENGTH) {
		return { status: "invalid", reason: "too-short" };
	}
	if (code.length > MAX_LENGTH) {
		return { status: "invalid", reason: "too-long" };
	}
	if (!/^[a-z0-9-]+$/u.test(code)) {
		return { status: "invalid", reason: "invalid-characters" };
	}
	if (code.startsWith("-") || code.endsWith("-") || code.includes("--")) {
		return { status: "invalid", reason: "bad-hyphen" };
	}
	return { status: "valid", code: brand(code) };
}

/** The address a QR code holds: in capitals, which keeps it in QR's alphanumeric mode. */
export function qrUrlOf(code: ShortLinkCode): string {
	return `HTTPS://KODE.EUS/Q/${code.toUpperCase()}`;
}
