import { callingCodeOf, splitCallingCode } from "./countries";

export type InvalidPhoneReason = "characters" | "too-short" | "too-long" | "calling-code";

export type PhoneNumberParse =
	| { readonly status: "empty" }
	| { readonly status: "invalid"; readonly reason: InvalidPhoneReason }
	| {
			readonly status: "valid";
			/** ISO 3166-1 alpha-2, taken from a pasted prefix when there is one. */
			readonly country: string;
			/** Without the plus: "34". */
			readonly callingCode: string;
			/** The national number's digits, without a trunk 0. */
			readonly national: string;
			/** E.164: "+34600112233". */
			readonly international: string;
			/** For people to read: "+34 600 112 233". */
			readonly formatted: string;
	  };

const MIN_DIGITS = 6;
/** E.164's limit, calling code included. */
const MAX_DIGITS = 15;

/** Digits, the separators people type, and a plus only at the start. */
const ALLOWED = /^\+?[\d\s().-]*$/u;

/** Countries whose leading 0 is part of the number, not a national trunk prefix. */
const KEEPS_TRUNK_ZERO: ReadonlySet<string> = new Set(["IT", "VA", "SM", "CI"]);

/** The number's digits after an international prefix ("+" or "00"), if it has one. */
function internationalDigits(number: string): string | undefined {
	const digits = number.replaceAll(/\D/gu, "");
	if (number.startsWith("+")) {
		return digits;
	}
	return digits.startsWith("00") ? digits.slice(2) : undefined;
}

function dropTrunkZero(country: string, national: string): string {
	return national.startsWith("0") && !KEEPS_TRUNK_ZERO.has(country)
		? national.slice(1)
		: national;
}

/** "600112233" as "600 112 233". */
function groupDigits(digits: string): string {
	return (digits.match(/\d{1,3}/gu) ?? []).join(" ");
}

/**
 * Reads a phone number as typed for `country`: separators are stripped, a pasted "+" or "00"
 * prefix picks the country, and a national trunk 0 is dropped, except where it belongs to the
 * number.
 */
export function parsePhoneNumber(country: string, number: string): PhoneNumberParse {
	const typed = number.trim();
	if (typed === "") {
		return { status: "empty" };
	}
	if (!ALLOWED.test(typed)) {
		return { status: "invalid", reason: "characters" };
	}
	const international = internationalDigits(typed);
	const split =
		international === undefined
			? { country, callingCode: callingCodeOf(country), rest: typed.replaceAll(/\D/gu, "") }
			: splitCallingCode(international, country);
	if (split?.callingCode === undefined) {
		return { status: "invalid", reason: "calling-code" };
	}
	const national = dropTrunkZero(split.country, split.rest);
	if (national.length < MIN_DIGITS) {
		return { status: "invalid", reason: "too-short" };
	}
	if (split.callingCode.length + national.length > MAX_DIGITS) {
		return { status: "invalid", reason: "too-long" };
	}
	return {
		status: "valid",
		country: split.country,
		callingCode: split.callingCode,
		national,
		international: `+${split.callingCode}${national}`,
		formatted: `+${split.callingCode} ${groupDigits(national)}`,
	};
}

/**
 * A number pasted with its international prefix, split into the country the prefix names and the
 * national number as typed, so the country chip can show it. Undefined for a national number or
 * an unknown prefix.
 */
export function splitInternational(
	number: string,
	country: string,
): { readonly country: string; readonly number: string } | undefined {
	const typed = number.trim();
	const international = internationalDigits(typed);
	if (international === undefined || !ALLOWED.test(typed)) {
		return undefined;
	}
	const split = splitCallingCode(international, country);
	if (split === undefined) {
		return undefined;
	}
	// Keep the national part as typed: skip the prefix and the code's digits, and the separators.
	let digitsToSkip = (typed.startsWith("+") ? 0 : 2) + split.callingCode.length;
	let index = 0;
	while (digitsToSkip > 0 && index < typed.length) {
		if (/\d/u.test(typed.charAt(index))) {
			digitsToSkip -= 1;
		}
		index += 1;
	}
	return { country: split.country, number: typed.slice(index).replace(/^[\s.-]+/u, "") };
}
