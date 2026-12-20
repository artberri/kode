import type { InvalidLinkReason } from "./parse-link";
import type { InvalidPhoneReason } from "./phone-number";
import type { QrEncodingMode } from "./qr-matrix";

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

/** How a WiFi network is secured, in the order the page offers them; WPA covers WPA2 and WPA3. */
export const WIFI_SECURITIES = ["wpa", "wep", "open"] as const;

export type WifiSecurity = (typeof WIFI_SECURITIES)[number];

/** How a location gives the place, in the order the page offers them. */
export const LOCATION_MODES = ["address", "coordinates"] as const;

export type LocationMode = (typeof LOCATION_MODES)[number];

/** The maps a location can open in, in the order the page offers them. */
export const LOCATION_MAPS = ["google-maps", "openstreetmap"] as const;

export type LocationMap = (typeof LOCATION_MAPS)[number];

/** The social networks a profile can be on, in the order the page offers them. */
export const SOCIAL_NETWORKS = [
	"instagram",
	"tiktok",
	"youtube",
	"x",
	"facebook",
	"linkedin",
	"mastodon",
	"bluesky",
	"telegram",
	"twitch",
] as const;

export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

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
	  }
	| {
			readonly type: "event";
			readonly title: string;
			/** Local `YYYY-MM-DDTHH:mm`, as typed; only its date counts for an all-day event. */
			readonly start: string;
			/** Optional, as `start`. */
			readonly end: string;
			/** Whole days: the times are kept, so switching back brings them. */
			readonly allDay: boolean;
			/** Where it happens; not `location`, which is the Kokapena type. */
			readonly place: string;
			readonly description: string;
			/** Its web address, for tickets or sign-up; not `link`, which is the Esteka type. */
			readonly url: string;
	  }
	| {
			readonly type: "location";
			readonly mode: LocationMode;
			/** As the map would search it: "Kultur Etxea, Azpeitia". Kept while on coordinates. */
			readonly address: string;
			/** Decimal degrees as typed, with a comma or a point; kept while on an address. */
			readonly latitude: string;
			readonly longitude: string;
			readonly map: LocationMap;
	  }
	| {
			readonly type: "social";
			readonly network: SocialNetwork;
			/** As typed: "kode.eus", "@kode.eus", a pasted profile link or, on Mastodon, "@kode@mastodon.eus". */
			readonly username: string;
			/** Mastodon's server, "mastodon.eus"; kept, and ignored, on the other networks. */
			readonly server: string;
	  };

/** The content of one type. */
export type ContentOf<Type extends QrContent["type"]> = Extract<QrContent, { type: Type }>;

/**
 * A payload someone else already worked out, such as a short link's address: drawn as it is, with
 * no content type behind it.
 */
export interface FixedPayload {
	readonly type: "payload";
	readonly payload: string;
	/** How it is written into the code: `byte` when left out. */
	readonly mode?: QrEncodingMode | undefined;
}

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
	  }
	| {
			readonly type: "event";
			readonly payload: string;
			/** The title, trimmed. */
			readonly title: string;
	  }
	| {
			readonly type: "location";
			readonly payload: string;
			readonly mode: LocationMode;
			/** What the map opens on, for people to read: the address, trimmed, or "43.1849, -2.2567". */
			readonly label: string;
	  }
	| {
			readonly type: "social";
			readonly payload: string;
			readonly network: SocialNetwork;
			/** Without "@" or the pasted link around it: "kode.eus". */
			readonly username: string;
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
	/** An event that ends before it starts. */
	| { readonly field: "end"; readonly reason: "before-start" }
	/** An event's web address, by Esteka's rule. */
	| { readonly field: "url"; readonly reason: InvalidLinkReason }
	/** Not a number from -90 to 90. */
	| { readonly field: "latitude"; readonly reason: "range" }
	/** Not a number from -180 to 180. */
	| { readonly field: "longitude"; readonly reason: "range" }
	/** Has a space, or a character the network doesn't allow in a profile's path. */
	| { readonly field: "username"; readonly reason: "invalid" }
	/** Not a domain such as "mastodon.eus". */
	| { readonly field: "server"; readonly reason: "invalid" }
	/** Over 32 UTF-8 bytes. */
	| { readonly field: "ssid"; readonly reason: "too-long" }
	/** Doesn't fit the security's passphrase length or hex key. */
	| { readonly field: "password"; readonly reason: "length" }
	| { readonly field: "payload"; readonly reason: "too-long"; readonly excessBytes: number };

export type ContentEncoding =
	| { readonly status: "empty" }
	| { readonly status: "invalid"; readonly problems: readonly ContentProblem[] }
	| { readonly status: "valid"; readonly encoded: EncodedContent };
