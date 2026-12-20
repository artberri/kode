// oxlint-disable import/max-dependencies -- one encoder per content type, so it grows with every type
import { encodeContact } from "./content/contact";
import { encodeEmail } from "./content/email";
import { encodeEvent } from "./content/event";
import { encodeLink } from "./content/link";
import { encodeLocation } from "./content/location";
import { encodePhone } from "./content/phone";
import { encodeSms } from "./content/sms";
import { encodeSocial } from "./content/social";
import { encodeText } from "./content/text";
import { encodeWhatsApp } from "./content/whatsapp";
import { encodeWifi } from "./content/wifi";
import type {
	ContentEncoding,
	ContentOf,
	EncodedContent,
	FixedPayload,
	QrContent,
} from "./qr-content";
import type { QrEncodingMode } from "./qr-matrix";

/**
 * The most a code may hold, in UTF-8 bytes, the same as the link limit. At level Q that is up to
 * version 31 (141 modules); version 25 (117 modules) stops at 715 bytes.
 */
export const MAX_PAYLOAD_BYTES = 1000;

const UTF8 = new TextEncoder();

/** Refuses a payload over `MAX_PAYLOAD_BYTES`, saying how many bytes to cut. */
export function limitPayload(encoded: EncodedContent): ContentEncoding {
	const excessBytes = UTF8.encode(encoded.payload).length - MAX_PAYLOAD_BYTES;
	if (excessBytes > 0) {
		return {
			status: "invalid",
			problems: [{ field: "payload", reason: "too-long", excessBytes }],
		};
	}
	return { status: "valid", encoded };
}

/** Turns what people filled in into the text the code holds, or says what is missing or wrong. */
export function encodeContent(content: QrContent): ContentEncoding {
	const result = encodeByType(content.type, content);
	return result.status === "valid" ? limitPayload(result.encoded) : result;
}

/** How a code's text is written: a ready payload says so itself, typed content is always bytes. */
export function encodingModeOf(source: QrContent | FixedPayload): QrEncodingMode {
	return source.type === "payload" ? (source.mode ?? "byte") : "byte";
}

/**
 * What a code is made of: typed content, encoded by its type, or a ready payload, held as it is
 * (as plain text) within the same size limit.
 */
export function encodeSource(source: QrContent | FixedPayload): ContentEncoding {
	if (source.type === "payload") {
		return limitPayload({ type: "text", payload: source.payload });
	}
	return encodeContent(source);
}

/** One encoder per type, so adding a type is one line here. */
const ENCODERS: {
	readonly [Type in QrContent["type"]]: (content: ContentOf<Type>) => ContentEncoding;
} = {
	link: encodeLink,
	text: encodeText,
	phone: encodePhone,
	whatsapp: encodeWhatsApp,
	sms: encodeSms,
	email: encodeEmail,
	wifi: encodeWifi,
	contact: encodeContact,
	event: encodeEvent,
	location: encodeLocation,
	social: encodeSocial,
};

function encodeByType<Type extends QrContent["type"]>(
	type: Type,
	content: ContentOf<Type>,
): ContentEncoding {
	return ENCODERS[type](content);
}
