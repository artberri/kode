// oxlint-disable import/max-dependencies -- the registry imports one form per content type, so it grows with every type
import type { ComponentType } from "react";

import type { IconName } from "@/shared/ui/icon";

import {
	type ContentOf,
	type EncodedContent,
	QR_CONTENT_TYPES,
	type QrContent,
} from "../../domain/qr-content";
import { ContactForm } from "./forms/contact-form";
import type { ContentFormProps } from "./forms/content-form";
import { EmailForm } from "./forms/email-form";
import { EventForm } from "./forms/event-form";
import { LinkForm } from "./forms/link-form";
import { LocationForm } from "./forms/location-form";
import { PhoneForm } from "./forms/phone-form";
import { SmsForm } from "./forms/sms-form";
import { SocialForm } from "./forms/social-form";
import { TextForm } from "./forms/text-form";
import { WhatsAppForm } from "./forms/whatsapp-form";
import { WifiForm } from "./forms/wifi-form";
import { SOCIAL_NETWORK_UI } from "./social-networks";

/** The types the generator offers: those with a form. */
export type OfferedType = QrContent["type"];

type EncodedOf<Type extends OfferedType> = Extract<EncodedContent, { type: Type }>;

/** Everything the page says about one type, so a new type is one entry here. */
interface ContentTypeUi<Type extends OfferedType> {
	/** The pill's label. */
	readonly label: string;
	readonly icon: IconName;
	readonly Form: ComponentType<ContentFormProps<Type>>;
	/** The content before anything is typed. */
	readonly empty: ContentOf<Type>;
	/** What the preview is named after, once the content is valid. */
	readonly previewName: (encoded: EncodedOf<Type>) => string;
	/** The preview's name while the content is invalid. */
	readonly waitingLabel: string;
	/** What scanning the code does, after "Eskaneatzean:". */
	readonly scanSentence: (encoded: EncodedOf<Type>) => string;
}

const CONTENT_TYPES: { readonly [Type in OfferedType]: ContentTypeUi<Type> } = {
	link: {
		label: "Esteka",
		icon: "link",
		Form: LinkForm,
		empty: { type: "link", link: "" },
		previewName: ({ link }) => link,
		waitingLabel: "QR kodearen aurrebista, esteka baliozko baten zain",
		scanSentence: ({ link }) => `${link} irekiko du nabigatzailean.`,
	},
	text: {
		label: "Testua",
		icon: "text",
		Form: TextForm,
		empty: { type: "text", text: "" },
		previewName: () => "testua",
		waitingLabel: "QR kodearen aurrebista, testu laburrago baten zain",
		scanSentence: () => "testua pantailan erakutsiko du, kopiatzeko prest.",
	},
	phone: {
		label: "Telefonoa",
		icon: "phone",
		Form: PhoneForm,
		empty: { type: "phone", country: "", number: "" },
		previewName: ({ number }) => `${number} zenbakira deitzeko`,
		waitingLabel: "QR kodearen aurrebista, telefono-zenbaki baten zain",
		scanSentence: ({ number }) => `${number} zenbakira deitzea proposatuko du.`,
	},
	whatsapp: {
		label: "WhatsApp",
		icon: "chat",
		Form: WhatsAppForm,
		empty: { type: "whatsapp", country: "", number: "", message: "" },
		previewName: ({ number }) => `${number} zenbakiari WhatsApp bidez idazteko`,
		waitingLabel: "QR kodearen aurrebista, WhatsApp zenbaki baten zain",
		scanSentence: ({ number, hasMessage }) =>
			`WhatsApp-en txata irekiko du ${number} zenbakiarekin${hasMessage ? ", mezua idatzita" : ""}.`,
	},
	sms: {
		label: "SMSa",
		icon: "sms",
		Form: SmsForm,
		empty: { type: "sms", country: "", number: "", message: "" },
		previewName: ({ number }) => `${number} zenbakira SMSa bidaltzeko`,
		waitingLabel: "QR kodearen aurrebista, telefono-zenbaki baten zain",
		scanSentence: ({ number, hasMessage }) =>
			`SMS bat prestatuko du ${number} zenbakira${hasMessage ? ", mezua idatzita" : ""}.`,
	},
	email: {
		label: "E-maila",
		icon: "mail",
		Form: EmailForm,
		empty: { type: "email", to: "", subject: "", message: "" },
		previewName: ({ to }) => `mezua ${to} helbidera`,
		waitingLabel: "QR kodearen aurrebista, helbide elektroniko baten zain",
		scanSentence: ({ to, hasMessage }) =>
			`posta-aplikazioa irekiko du ${to} helbidera idazteko${hasMessage ? ", mezua idatzita" : ""}.`,
	},
	wifi: {
		label: "Wifi",
		icon: "wifi",
		Form: WifiForm,
		empty: { type: "wifi", ssid: "", security: "wpa", password: "", hidden: false },
		previewName: ({ ssid }) => `${ssid} sarea`,
		waitingLabel: "QR kodearen aurrebista, wifi sare baten zain",
		scanSentence: ({ ssid, hasPassword }) =>
			`${ssid} sarera konektatzea proposatuko du${hasPassword ? ", pasahitza idatzi gabe" : ""}.`,
	},
	contact: {
		label: "Kontaktua",
		icon: "contact",
		Form: ContactForm,
		empty: {
			type: "contact",
			firstName: "",
			lastName: "",
			country: "",
			phone: "",
			email: "",
			organisation: "",
			jobTitle: "",
			website: "",
			street: "",
			town: "",
			postcode: "",
			note: "",
		},
		previewName: ({ name }) => `${name} kontaktua`,
		waitingLabel: "QR kodearen aurrebista, kontaktu baten zain",
		scanSentence: ({ name }) => `${name} kontaktuetan gordetzea proposatuko du.`,
	},
	event: {
		label: "Ekitaldia",
		icon: "calendar",
		Form: EventForm,
		empty: {
			type: "event",
			title: "",
			start: "",
			end: "",
			allDay: false,
			place: "",
			description: "",
			url: "",
		},
		previewName: ({ title }) => `${title} ekitaldia`,
		waitingLabel: "QR kodearen aurrebista, ekitaldi baten zain",
		scanSentence: ({ title }) => `${title} egutegian gehitzea proposatuko du.`,
	},
	location: {
		label: "Kokapena",
		icon: "pin",
		Form: LocationForm,
		empty: {
			type: "location",
			mode: "address",
			address: "",
			latitude: "",
			longitude: "",
			map: "google-maps",
		},
		previewName: ({ label }) => `mapa, ${label}`,
		waitingLabel: "QR kodearen aurrebista, leku baten zain",
		scanSentence: ({ mode, label }) =>
			mode === "address"
				? `mapa irekiko du helbide honetan: ${label}.`
				: `mapa irekiko du koordenatu hauetan: ${label}.`,
	},
	social: {
		label: "Sare sozialak",
		icon: "share",
		Form: SocialForm,
		empty: { type: "social", network: "instagram", username: "", server: "" },
		previewName: ({ network, username }) =>
			`${username} ${SOCIAL_NETWORK_UI[network].label} profila`,
		waitingLabel: "QR kodearen aurrebista, erabiltzaile-izen baten zain",
		scanSentence: ({ network }) =>
			`zure ${SOCIAL_NETWORK_UI[network].label} profila irekiko du.`,
	},
};

/** Every offered type, in the design system's order. */
export const OFFERED_TYPES: readonly OfferedType[] = QR_CONTENT_TYPES.filter(
	(type): type is OfferedType => type in CONTENT_TYPES,
);

export function contentTypeUi<Type extends OfferedType>(type: Type): ContentTypeUi<Type> {
	return CONTENT_TYPES[type];
}

/** One empty content per type, to keep what was typed in each while switching. */
export type ContentDrafts = { readonly [Type in OfferedType]: ContentOf<Type> };

export const EMPTY_DRAFTS: ContentDrafts = {
	link: CONTENT_TYPES.link.empty,
	text: CONTENT_TYPES.text.empty,
	phone: CONTENT_TYPES.phone.empty,
	whatsapp: CONTENT_TYPES.whatsapp.empty,
	sms: CONTENT_TYPES.sms.empty,
	email: CONTENT_TYPES.email.empty,
	wifi: CONTENT_TYPES.wifi.empty,
	contact: CONTENT_TYPES.contact.empty,
	event: CONTENT_TYPES.event.empty,
	location: CONTENT_TYPES.location.empty,
	social: CONTENT_TYPES.social.empty,
};

function previewNameAs<Type extends OfferedType>(type: Type, encoded: EncodedOf<Type>): string {
	return contentTypeUi(type).previewName(encoded);
}

/** What the preview of valid content is named after: the link, or the type. */
export function previewNameOf(encoded: EncodedContent): string {
	return previewNameAs(encoded.type, encoded);
}

function scanSentenceAs<Type extends OfferedType>(type: Type, encoded: EncodedOf<Type>): string {
	return contentTypeUi(type).scanSentence(encoded);
}

/** What scanning a code with this content does, in the person's terms. */
export function scanSentenceOf(encoded: EncodedContent): string {
	return scanSentenceAs(encoded.type, encoded);
}
