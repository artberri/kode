import { useCallback, useMemo } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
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
function PhoneLabel() {
	return (
		<>
			{m.form_contact_phone_label()}
			<span className="text-small font-medium text-ink-muted">
				{" "}
				{m.shared_field_optional()}
			</span>
		</>
	);
}

const PHONE_LABEL = <PhoneLabel />;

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
					label={m.form_contact_first_name_label()}
					autoComplete="given-name"
					value={content.firstName}
					onChange={changeFirstName}
					placeholder={m.form_contact_first_name_placeholder()}
					error={tooLongError(result, m.form_contact_too_long)}
				/>
				<TextField
					id="contact-last-name"
					label={m.form_contact_last_name_label()}
					optional
					autoComplete="family-name"
					value={content.lastName}
					onChange={changeLastName}
					placeholder={m.form_contact_last_name_placeholder()}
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
		<Disclosure title={m.form_contact_work_section()} defaultOpen>
			<div className={GRID}>
				<TextField
					id="contact-organisation"
					label={m.form_contact_organisation_label()}
					optional
					autoComplete="organization"
					value={content.organisation}
					onChange={changeOrganisation}
					placeholder={m.form_contact_organisation_placeholder()}
				/>
				<TextField
					id="contact-job-title"
					label={m.form_contact_job_title_label()}
					optional
					autoComplete="organization-title"
					value={content.jobTitle}
					onChange={changeJobTitle}
					placeholder={m.form_contact_job_title_placeholder()}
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
		<Disclosure title={m.form_contact_address_section()}>
			<TextField
				id="contact-street"
				label={m.form_contact_street_label()}
				optional
				autoComplete="street-address"
				value={content.street}
				onChange={changeStreet}
				placeholder={m.form_contact_street_placeholder()}
			/>
			<div className={GRID}>
				<TextField
					id="contact-town"
					label={m.form_contact_town_label()}
					optional
					autoComplete="address-level2"
					value={content.town}
					onChange={changeTown}
					placeholder={m.form_contact_town_placeholder()}
				/>
				<TextField
					id="contact-postcode"
					label={m.form_contact_postcode_label()}
					optional
					autoComplete="postal-code"
					value={content.postcode}
					onChange={changePostcode}
					placeholder={m.form_contact_postcode_placeholder()}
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
			<Disclosure title={m.form_contact_website_section()}>
				<WebsiteField value={content.website} onChange={changeWebsite} result={result} />
			</Disclosure>
			<AddressSection {...props} />
			<Disclosure title={m.form_contact_note_section()}>
				<TextArea
					id="contact-note"
					label={m.form_contact_note_label()}
					optional
					value={content.note}
					onChange={changeNote}
					maxLength={MAX_NOTE_LENGTH}
					hint={m.form_contact_note_hint()}
				/>
			</Disclosure>
		</div>
	);
}

/**
 * Kontaktua: a person's card. The first name is all it needs; the phone, email and website are
 * checked as Telefonoa, E-maila and Esteka check them. A code over the byte limit is told under the
 * first name, which no closed section can hide.
 */
export function ContactForm(props: ContentFormProps<"contact">) {
	return (
		<>
			<PersonFields {...props} />
			<OptionalSections {...props} />
			<p className="m-0 text-small text-ink-muted">{m.form_contact_density_note()}</p>
		</>
	);
}
