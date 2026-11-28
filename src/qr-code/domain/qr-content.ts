import type { InvalidLinkReason } from "./parse-link";
import type { InvalidPhoneReason } from "./phone-number";

/** Every kind of content a code can hold, in the order the page offers them. */
export const QR_CONTENT_TYPES = [
	"link",
	"text",
	"phone",
	"whatsapp",
	"sms",
	"email",
	"wifi",
	"contact",
	"event",
	"location",
	"social",
] as const;

export type QrContentType = (typeof QR_CONTENT_TYPES)[number];

/** Each type as people see it in the downloaded file's name: `kode-esteka.png`. */
export const DOWNLOAD_NAMES: Readonly<Record<QrContentType, string>> = {
	link: "esteka",
	text: "testua",
	phone: "telefonoa",
	whatsapp: "whatsapp",
	sms: "sms",
	email: "e-maila",
	wifi: "wifi",
	contact: "kontaktua",
	event: "ekitaldia",
	location: "kokapena",
	social: "sareak",
};

/** What people filled in for one type, as they typed it. */
export type QrContent =
	| { readonly type: "link"; readonly link: string }
	| { readonly type: "text"; readonly text: string }
	| {
			readonly type: "phone";
			/** ISO 3166-1 alpha-2; empty until people type, when the browser's default fills it. */
			readonly country: string;
			readonly number: string;
	  }
	| {
			readonly type: "whatsapp";
			/** ISO 3166-1 alpha-2; empty until people type, when the browser's default fills it. */
			readonly country: string;
			readonly number: string;
			/** Optional: written in the chat, for people to send. */
			readonly message: string;
	  }
	| {
			readonly type: "sms";
			/** ISO 3166-1 alpha-2; empty until people type, when the browser's default fills it. */
			readonly country: string;
			readonly number: string;
			/** Optional: written in the SMS, for people to send. */
			readonly message: string;
	  }
	| {
			readonly type: "email";
			/** The recipient's address. */
			readonly to: string;
			/** Optional. */
			readonly subject: string;
			/** Optional: the email's body, for people to send. */
			readonly message: string;
	  };

/** The content of one type. */
export type ContentOf<Type extends QrContent["type"]> = Extract<QrContent, { type: Type }>;

/** The text a code holds, with what the UI needs to describe it, per type. */
export type EncodedContent =
	| {
			readonly type: "link";
			readonly payload: string;
			/** The normalised link. */
			readonly link: string;
			readonly schemeAdded: boolean;
	  }
	| { readonly type: "text"; readonly payload: string }
	| {
			readonly type: "phone";
			readonly payload: string;
			/** For people to read: "+34 600 112 233". */
			readonly number: string;
	  }
	| {
			readonly type: "whatsapp";
			readonly payload: string;
			/** For people to read: "+34 600 112 233". */
			readonly number: string;
			readonly hasMessage: boolean;
	  }
	| {
			readonly type: "sms";
			readonly payload: string;
			/** For people to read: "+34 600 112 233". */
			readonly number: string;
			readonly hasMessage: boolean;
	  }
	| {
			readonly type: "email";
			readonly payload: string;
			/** The address, trimmed. */
			readonly to: string;
			readonly hasMessage: boolean;
	  };

/** A field that is wrong, with a reason code; the UI words it. */
export type ContentProblem =
	| { readonly field: "link"; readonly reason: InvalidLinkReason }
	| { readonly field: "number"; readonly reason: InvalidPhoneReason }
	| { readonly field: "to"; readonly reason: "address" }
	| { readonly field: "payload"; readonly reason: "too-long"; readonly excessBytes: number };

export type ContentEncoding =
	| { readonly status: "empty" }
	| { readonly status: "invalid"; readonly problems: readonly ContentProblem[] }
	| { readonly status: "valid"; readonly encoded: EncodedContent };
