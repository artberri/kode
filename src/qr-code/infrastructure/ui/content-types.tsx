// oxlint-disable import/max-dependencies -- the registry imports one form per content type, so it grows with every type
import type { ComponentType } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import type { IconName } from "@/shared/ui/icon";

import type { DesignQrCodeResult } from "../../application/design-qr-code";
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
	readonly label: () => string;
	readonly icon: IconName;
	readonly Form: ComponentType<ContentFormProps<Type>>;
	/** The content before anything is typed. */
	readonly empty: ContentOf<Type>;
	/** The preview's name once the content is valid, after what it holds. */
	readonly previewLabel: (encoded: EncodedOf<Type>) => string;
	/** The preview's name while the content is invalid. */
	readonly waitingLabel: () => string;
	/** What scanning the code does, after the "Eskaneatzean:" lead. */
	readonly scanSentence: (encoded: EncodedOf<Type>) => string;
}

const CONTENT_TYPES: { readonly [Type in OfferedType]: ContentTypeUi<Type> } = {
	link: {
		label: m.generator_content_type_link,
		icon: "link",
		Form: LinkForm,
		empty: { type: "link", link: "" },
		previewLabel: ({ link }) => m.generator_preview_link({ link }),
		waitingLabel: m.generator_preview_waiting_link,
		scanSentence: ({ link }) => m.generator_scan_link({ link }),
	},
	text: {
		label: m.generator_content_type_text,
		icon: "text",
		Form: TextForm,
		empty: { type: "text", text: "" },
		previewLabel: () => m.generator_preview_text(),
		waitingLabel: m.generator_preview_waiting_text,
		scanSentence: () => m.generator_scan_text(),
	},
	phone: {
		label: m.generator_content_type_phone,
		icon: "phone",
		Form: PhoneForm,
		empty: { type: "phone", country: "", number: "" },
		previewLabel: ({ number }) => m.generator_preview_phone({ number }),
		waitingLabel: m.generator_preview_waiting_phone,
		scanSentence: ({ number }) => m.generator_scan_phone({ number }),
	},
	whatsapp: {
		label: () => "WhatsApp",
		icon: "chat",
		Form: WhatsAppForm,
		empty: { type: "whatsapp", country: "", number: "", message: "" },
		previewLabel: ({ number }) => m.generator_preview_whatsapp({ number }),
		waitingLabel: m.generator_preview_waiting_whatsapp,
		scanSentence: ({ number, hasMessage }) =>
			hasMessage
				? m.generator_scan_whatsapp_with_message({ number })
				: m.generator_scan_whatsapp({ number }),
	},
	sms: {
		label: m.generator_content_type_sms,
		icon: "sms",
		Form: SmsForm,
		empty: { type: "sms", country: "", number: "", message: "" },
		previewLabel: ({ number }) => m.generator_preview_sms({ number }),
		waitingLabel: m.generator_preview_waiting_sms,
		scanSentence: ({ number, hasMessage }) =>
			hasMessage
				? m.generator_scan_sms_with_message({ number })
				: m.generator_scan_sms({ number }),
	},
	email: {
		label: m.generator_content_type_email,
		icon: "mail",
		Form: EmailForm,
		empty: { type: "email", to: "", subject: "", message: "" },
		previewLabel: ({ to }) => m.generator_preview_email({ to }),
		waitingLabel: m.generator_preview_waiting_email,
		scanSentence: ({ to, hasMessage }) =>
			hasMessage
				? m.generator_scan_email_with_message({ to })
				: m.generator_scan_email({ to }),
	},
	wifi: {
		label: m.generator_content_type_wifi,
		icon: "wifi",
		Form: WifiForm,
		empty: { type: "wifi", ssid: "", security: "wpa", password: "", hidden: false },
		previewLabel: ({ ssid }) => m.generator_preview_wifi({ ssid }),
		waitingLabel: m.generator_preview_waiting_wifi,
		scanSentence: ({ ssid, hasPassword }) =>
			hasPassword
				? m.generator_scan_wifi_with_password({ ssid })
				: m.generator_scan_wifi({ ssid }),
	},
	contact: {
		label: m.generator_content_type_contact,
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
		previewLabel: ({ name }) => m.generator_preview_contact({ name }),
		waitingLabel: m.generator_preview_waiting_contact,
		scanSentence: ({ name }) => m.generator_scan_contact({ name }),
	},
	event: {
		label: m.generator_content_type_event,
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
		previewLabel: ({ title }) => m.generator_preview_event({ title }),
		waitingLabel: m.generator_preview_waiting_event,
		scanSentence: ({ title }) => m.generator_scan_event({ title }),
	},
	location: {
		label: m.generator_content_type_location,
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
		previewLabel: ({ label }) => m.generator_preview_location({ place: label }),
		waitingLabel: m.generator_preview_waiting_location,
		scanSentence: ({ mode, label }) =>
			mode === "address"
				? m.generator_scan_location_address({ place: label })
				: m.generator_scan_location_coordinates({ place: label }),
	},
	social: {
		label: m.generator_content_type_social,
		icon: "share",
		Form: SocialForm,
		empty: { type: "social", network: "instagram", username: "", server: "" },
		previewLabel: ({ network, username }) =>
			m.generator_preview_social({ username, network: SOCIAL_NETWORK_UI[network].label }),
		waitingLabel: m.generator_preview_waiting_social,
		scanSentence: ({ network }) =>
			m.generator_scan_social({ network: SOCIAL_NETWORK_UI[network].label }),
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

function previewLabelAs<Type extends OfferedType>(type: Type, encoded: EncodedOf<Type>): string {
	return contentTypeUi(type).previewLabel(encoded);
}

/**
 * How the preview names itself: after the content once it is valid, as the sample while nothing is
 * typed, or by what it waits for.
 */
export function previewLabelOf(
	type: OfferedType,
	result: DesignQrCodeResult,
	sampleLink: string,
): string {
	if (result.status === "ready") {
		return previewLabelAs(result.encoded.type, result.encoded);
	}
	return result.status === "empty"
		? m.generator_preview_sample({ link: sampleLink })
		: contentTypeUi(type).waitingLabel();
}

function scanSentenceAs<Type extends OfferedType>(type: Type, encoded: EncodedOf<Type>): string {
	return contentTypeUi(type).scanSentence(encoded);
}

/** What scanning a code with this content does, in the person's terms. */
export function scanSentenceOf(encoded: EncodedContent): string {
	return scanSentenceAs(encoded.type, encoded);
}
