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

/** How a WiFi network is secured, in the order the page offers them; WPA covers WPA2 and WPA3. */
export const WIFI_SECURITIES = ["wpa", "wep", "open"] as const;

export type WifiSecurity = (typeof WIFI_SECURITIES)[number];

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
	  }
	| {
			readonly type: "wifi";
			/** The network's name, spaces kept: they are part of it. */
			readonly ssid: string;
			readonly security: WifiSecurity;
			/** Kept while the network is open, so choosing a security again brings it back. */
			readonly password: string;
			/** The network doesn't broadcast its name. */
			readonly hidden: boolean;
	  }
	| {
			readonly type: "contact";
			/** The only field a card needs. */
			readonly firstName: string;
			readonly lastName: string;
			/** The phone's country, ISO 3166-1 alpha-2; empty until people type, as Telefonoa's. */
			readonly country: string;
			readonly phone: string;
			readonly email: string;
			readonly organisation: string;
			readonly jobTitle: string;
			/** Its web address; not `link`, which is the Esteka type. */
			readonly website: string;
			readonly street: string;
			readonly town: string;
			readonly postcode: string;
			readonly note: string;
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
	  }
	| {
			readonly type: "wifi";
			readonly payload: string;
			readonly ssid: string;
			/** False for an open network. */
			readonly hasPassword: boolean;
	  }
	| {
			readonly type: "contact";
			readonly payload: string;
			/** The full name: "Miren Etxeberria Goñi". */
			readonly name: string;
	  };

/** A field that is wrong, with a reason code; the UI words it. */
export type ContentProblem =
	| { readonly field: "link"; readonly reason: InvalidLinkReason }
	/** The phone number of any type that holds one, a card's included. */
	| { readonly field: "number"; readonly reason: InvalidPhoneReason }
	| { readonly field: "to"; readonly reason: "address" }
	/** A card's email address, by E-maila's rule. */
	| { readonly field: "email"; readonly reason: "address" }
	/** A card's web address, by Esteka's rule. */
	| { readonly field: "website"; readonly reason: InvalidLinkReason }
	/** Over 32 UTF-8 bytes. */
	| { readonly field: "ssid"; readonly reason: "too-long" }
	/** Doesn't fit the security's passphrase length or hex key. */
	| { readonly field: "password"; readonly reason: "length" }
	| { readonly field: "payload"; readonly reason: "too-long"; readonly excessBytes: number };

export type ContentEncoding =
	| { readonly status: "empty" }
	| { readonly status: "invalid"; readonly problems: readonly ContentProblem[] }
	| { readonly status: "valid"; readonly encoded: EncodedContent };
