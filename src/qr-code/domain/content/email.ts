import type { ContentEncoding, ContentOf } from "../qr-content";

/**
 * One address, as people write them: something before a single "@", then a domain of at least two
 * labels whose last has two or more characters. No spaces anywhere, and no commas, which a mailto
 * reads as a second recipient.
 */
const ADDRESS = /^[^\s@,]+@(?:[^\s@,.]+\.)+[^\s@,.]{2,}$/u;

/** Whether an address looks like one people can write to, as `ADDRESS` describes. */
export function isEmailAddress(address: string): boolean {
	return ADDRESS.test(address);
}

/** What `encodeURIComponent` escapes that RFC 6068 lets an address keep: "$", "+", ";", ":" and "@". */
const ADDRESS_DELIMITERS = /%(?:24|2B|3B|3A|40)/gu;

/** Percent-encodes a header value: spaces as %20, line breaks as CRLF, as RFC 6068 asks. */
function encodeValue(value: string): string {
	// A field cut at its limit can leave half an emoji, which encodeURIComponent throws on.
	return encodeURIComponent(value.toWellFormed().replaceAll(/\r?\n/gu, "\r\n"));
}

/**
 * An email, as `mailto:<address>`, with `subject` and `body` only when they are filled. The
 * address is checked, then percent-encoded where a mailto needs it.
 */
export function encodeEmail({ to, subject, message }: ContentOf<"email">): ContentEncoding {
	const address = to.trim();
	if (address === "") {
		return { status: "empty" };
	}
	if (!isEmailAddress(address)) {
		return { status: "invalid", problems: [{ field: "to", reason: "address" }] };
	}
	const hasMessage = message.trim() !== "";
	const query = [
		...(subject.trim() === "" ? [] : [`subject=${encodeValue(subject)}`]),
		...(hasMessage ? [`body=${encodeValue(message)}`] : []),
	].join("&");
	const encodedAddress = encodeURIComponent(address).replaceAll(ADDRESS_DELIMITERS, (escaped) =>
		decodeURIComponent(escaped),
	);
	return {
		status: "valid",
		encoded: {
			type: "email",
			payload: `mailto:${encodedAddress}${query === "" ? "" : `?${query}`}`,
			to: address,
			hasMessage,
		},
	};
}
