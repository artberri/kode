import type { ContentEncoding, ContentOf } from "../qr-content";
import { readNumber } from "./phone";

/**
 * A WhatsApp chat, as a `wa.me` link: the number in international format without the plus, and
 * the message, when there is one, percent-encoded in `?text=`.
 */
export function encodeWhatsApp({
	country,
	number,
	message,
}: ContentOf<"whatsapp">): ContentEncoding {
	const read = readNumber(country, number);
	if (read.status !== "valid") {
		return read;
	}
	const link = `https://wa.me/${read.phone.callingCode}${read.phone.national}`;
	const hasMessage = message.trim() !== "";
	return {
		status: "valid",
		encoded: {
			type: "whatsapp",
			// A field cut at its limit can leave half an emoji, which encodeURIComponent throws on.
			payload: hasMessage
				? `${link}?text=${encodeURIComponent(message.toWellFormed())}`
				: link,
			number: read.phone.formatted,
			hasMessage,
		},
	};
}
