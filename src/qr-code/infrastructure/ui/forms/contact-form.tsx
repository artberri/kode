import { useCallback, useMemo } from "react";

import { Disclosure } from "@/shared/ui/disclosure";
import { TextArea } from "@/shared/ui/text-area";
import { TextField } from "@/shared/ui/text-field";

import type { ContentOf } from "../../../domain/qr-content";
import { EmailField, WebsiteField } from "./contact-checked-fields";
import type { ContentFormProps } from "./content-form";
import { PhoneNumberInput, type PhoneNumberValue } from "./phone-number-input";
import { tooLongError } from "./too-long-error";

type Contact = ContentOf<"contact">;

type TextKey = Exclude<keyof Contact, "type" | "country" | "phone">;

/** The most a note may hold, as the design shows. */
const MAX_NOTE_LENGTH = 200;

const GRID = "grid gap-space-5 min-[480px]:grid-cols-2";

/** Changes one of the card's text fields, keeping the others. */
function useContactField(content: Contact, onChange: (content: Contact) => void, key: TextKey) {
	return useCallback(
		(value: string) => {
			onChange({ ...content, [key]: value });
		},
		[onChange, content, key],
	);
}

/** "Telefonoa (aukerakoa)": PhoneField has no `optional`, so the label carries it. */
function OptionalLabel({ children }: { readonly children: string }) {
	return (
		<>
			{children}
			<span className="text-small font-medium text-ink-muted"> (aukerakoa)</span>
		</>
	);
}

const PHONE_LABEL = <OptionalLabel>Telefonoa</OptionalLabel>;

/** The card's phone, with Telefonoa's country chip and rules. */
function CardPhone({ content, onChange, result }: ContentFormProps<"contact">) {
	const phone = useMemo(
		() => ({ country: content.country, number: content.phone }),
		[content.country, content.phone],
	);
	const changePhone = useCallback(
		(value: PhoneNumberValue) => {
			onChange({ ...content, country: value.country, phone: value.number });
		},
		[onChange, content],
	);
	return (
		<PhoneNumberInput
			id="contact-phone"
			label={PHONE_LABEL}
			value={phone}
			onChange={changePhone}
			result={result}
			success={undefined}
		/>
	);
}

/** Who the card is: the first name, which it needs, then optional last names, phone and email. */
function PersonFields(props: ContentFormProps<"contact">) {
	const { content, onChange, result } = props;
	const changeFirstName = useContactField(content, onChange, "firstName");
	const changeLastName = useContactField(content, onChange, "lastName");
	const changeEmail = useContactField(content, onChange, "email");
	return (
		<>
			<div className={GRID}>
				<TextField
					id="contact-first-name"
					label="Izena"
					autoComplete="given-name"
					value={content.firstName}
					onChange={changeFirstName}
					placeholder="Miren"
					error={
						content.note.trim() === "" ? tooLongError(result, "Kontaktu") : undefined
					}
				/>
				<TextField
					id="contact-last-name"
					label="Abizenak"
					optional
					autoComplete="family-name"
					value={content.lastName}
					onChange={changeLastName}
					placeholder="Etxeberria Goñi"
				/>
			</div>
			<div className={GRID}>
				<CardPhone {...props} />
				<EmailField value={content.email} onChange={changeEmail} result={result} />
			</div>
		</>
	);
}

/** Lana, open from the start: where the person works. */
function WorkSection({ content, onChange }: ContentFormProps<"contact">) {
	const changeOrganisation = useContactField(content, onChange, "organisation");
	const changeJobTitle = useContactField(content, onChange, "jobTitle");
	return (
		<Disclosure title="Lana" defaultOpen>
			<div className={GRID}>
				<TextField
					id="contact-organisation"
					label="Erakundea"
					optional
					autoComplete="organization"
					value={content.organisation}
					onChange={changeOrganisation}
					placeholder="Kafetegia Elkartea"
				/>
				<TextField
					id="contact-job-title"
					label="Kargua"
					optional
					autoComplete="organization-title"
					value={content.jobTitle}
					onChange={changeJobTitle}
					placeholder="Arduraduna"
				/>
			</div>
		</Disclosure>
	);
}

function AddressSection({ content, onChange }: ContentFormProps<"contact">) {
	const changeStreet = useContactField(content, onChange, "street");
	const changeTown = useContactField(content, onChange, "town");
	const changePostcode = useContactField(content, onChange, "postcode");
	return (
		<Disclosure title="Helbidea">
			<TextField
				id="contact-street"
				label="Kalea eta zenbakia"
				optional
				autoComplete="street-address"
				value={content.street}
				onChange={changeStreet}
				placeholder="Nagusia kalea 12"
			/>
			<div className={GRID}>
				<TextField
					id="contact-town"
					label="Herria"
					optional
					autoComplete="address-level2"
					value={content.town}
					onChange={changeTown}
					placeholder="Azpeitia"
				/>
				<TextField
					id="contact-postcode"
					label="Posta-kodea"
					optional
					autoComplete="postal-code"
					value={content.postcode}
					onChange={changePostcode}
					placeholder="20730"
				/>
			</div>
		</Disclosure>
	);
}

/** The optional sections, Lana open and the rest closed; closed, their fields still count. */
function OptionalSections(props: ContentFormProps<"contact">) {
	const { content, onChange, result } = props;
	const changeWebsite = useContactField(content, onChange, "website");
	const changeNote = useContactField(content, onChange, "note");
	return (
		<div className="flex flex-col">
			<WorkSection {...props} />
			<Disclosure title="Webgunea">
				<WebsiteField value={content.website} onChange={changeWebsite} result={result} />
			</Disclosure>
			<AddressSection {...props} />
			<Disclosure title="Oharra">
				<TextArea
					id="contact-note"
					label="Oharra"
					optional
					value={content.note}
					onChange={changeNote}
					maxLength={MAX_NOTE_LENGTH}
					hint="Lerro bat edo bi, kontaktuarekin gordetzeko."
					error={content.note.trim() === "" ? undefined : tooLongError(result, "Ohar")}
				/>
			</Disclosure>
		</div>
	);
}

/**
 * Kontaktua: a person's card. The first name is all it needs; the phone, email and website are
 * checked as Telefonoa, E-maila and Esteka check them. A code over the byte limit is told under the
 * note, or under the first name when the note is empty.
 */
export function ContactForm(props: ContentFormProps<"contact">) {
	return (
		<>
			<PersonFields {...props} />
			<OptionalSections {...props} />
			<p className="m-0 text-small text-ink-muted">
				Zenbat eta datu gehiago, orduan eta QR trinkoagoa: begiratu dentsitatea ondoan.
			</p>
		</>
	);
}
