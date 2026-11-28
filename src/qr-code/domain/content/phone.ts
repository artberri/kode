import { parsePhoneNumber, type PhoneNumberParse } from "../phone-number";
import type { ContentEncoding, ContentOf } from "../qr-content";

type ValidPhoneNumber = Extract<PhoneNumberParse, { status: "valid" }>;

/** A number read for a type that holds one: empty, refused with its problem, or valid. */
export type NumberReading =
	| Exclude<ContentEncoding, { status: "valid" }>
	| { readonly status: "valid"; readonly phone: ValidPhoneNumber };

/** Reads the number of a type that calls or writes to one. */
export function readNumber(country: string, number: string): NumberReading {
	const parsed = parsePhoneNumber(country, number);
	if (parsed.status === "invalid") {
		return { status: "invalid", problems: [{ field: "number", reason: parsed.reason }] };
	}
	return parsed.status === "empty" ? parsed : { status: "valid", phone: parsed };
}

/** A phone number, as a `tel:` link in international format: the code offers to call it. */
export function encodePhone({ country, number }: ContentOf<"phone">): ContentEncoding {
	const read = readNumber(country, number);
	if (read.status !== "valid") {
		return read;
	}
	return {
		status: "valid",
		encoded: {
			type: "phone",
			payload: `tel:${read.phone.international}`,
			number: read.phone.formatted,
		},
	};
}
