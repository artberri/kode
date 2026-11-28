import type { ContentEncoding, ContentOf } from "../qr-content";
import { readNumber } from "./phone";

/**
 * An SMS, as `SMSTO:<number>:<message>`: the number in international format, then the message as
 * typed. The colon after the number stays without a message, as scanners expect.
 */
export function encodeSms({ country, number, message }: ContentOf<"sms">): ContentEncoding {
	const read = readNumber(country, number);
	if (read.status !== "valid") {
		return read;
	}
	const hasMessage = message.trim() !== "";
	return {
		status: "valid",
		encoded: {
			type: "sms",
			payload: `SMSTO:${read.phone.international}:${hasMessage ? message : ""}`,
			number: read.phone.formatted,
			hasMessage,
		},
	};
}
