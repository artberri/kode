import { parsePhoneNumber } from "../phone-number";
import type { ContentEncoding, QrContent } from "../qr-content";

/** A phone number, as a `tel:` link in international format: the code offers to call it. */
export function encodePhone({
	country,
	number,
}: Extract<QrContent, { type: "phone" }>): ContentEncoding {
	const parsed = parsePhoneNumber(country, number);
	if (parsed.status === "empty") {
		return parsed;
	}
	if (parsed.status === "invalid") {
		return { status: "invalid", problems: [{ field: "number", reason: parsed.reason }] };
	}
	return {
		status: "valid",
		encoded: {
			type: "phone",
			payload: `tel:${parsed.international}`,
			number: parsed.formatted,
		},
	};
}
