"use client";

import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Disclosure } from "@/shared/ui/disclosure";
import { Icon } from "@/shared/ui/icon";
import { SubmitButton } from "@/shared/ui/submit-button";
import { TextField, type TextFieldProps } from "@/shared/ui/text-field";

import {
	LINK_FORM_FIELDS,
	type ShortLinkFormState,
	type ShortLinkFormValues,
} from "../web/link-page-handlers";
import { LINKS_PAGE, SHORT_LINK_PREFIX } from "../web/paths";

// The parts of `ShortLinkForm`: its fields, the note above the edit form and its buttons.

type Invalid = Extract<ShortLinkFormState, { status: "invalid" }>;
type Field = Invalid["field"];

/** What each refused field says, by its reason, in the words the form's fields use. */
const ERRORS: { readonly [Reason in Invalid["reason"]]: () => string } = {
	"invalid-destination": m.dashboard_links_destination_invalid,
	"unsupported-scheme": m.dashboard_links_destination_unsupported_scheme,
	"too-long": m.dashboard_links_destination_too_long,
	loop: m.dashboard_links_destination_loop,
	"ip-address": m.dashboard_links_destination_ip_address,
	"other-shortener": m.dashboard_links_destination_other_shortener,
	"unsafe-destination": m.dashboard_links_destination_unsafe,
	"too-short": m.dashboard_links_form_code_length,
	"invalid-characters": m.dashboard_links_form_code_characters,
	"bad-hyphen": m.dashboard_links_form_code_characters,
	reserved: m.dashboard_links_form_code_reserved,
	"code-taken": m.dashboard_links_form_code_taken,
	"title-too-long": m.dashboard_links_form_title_too_long,
	"campaign-too-long": m.dashboard_links_form_campaign_too_long,
};

/** The code's length error reads the same whether it is too short or too long. */
function errorText({ field, reason }: Invalid): string {
	return field === "code" && reason === "too-long"
		? m.dashboard_links_form_code_length()
		: ERRORS[reason]();
}

/** The message under a field: its error after a refused post. */
function errorFor(state: ShortLinkFormState, field: Field): string | undefined {
	return state.status === "invalid" && state.field === field ? errorText(state) : undefined;
}

export const CAMPAIGN_FIELDS = ["source", "medium", "campaign"] as const;
type CampaignKey = (typeof CAMPAIGN_FIELDS)[number];

const CAMPAIGN_LABELS: { readonly [Key in CampaignKey]: () => string } = {
	source: m.dashboard_links_form_source_label,
	medium: m.dashboard_links_form_medium_label,
	campaign: m.dashboard_links_form_campaign_label,
};

const CAMPAIGN_PLACEHOLDERS: { readonly [Key in CampaignKey]: string } = {
	source: "instagram",
	medium: "bio",
	campaign: "udaberria",
};

export interface FieldsProps {
	readonly state: ShortLinkFormState;
	readonly values: ShortLinkFormValues;
	readonly onChange: (key: keyof ShortLinkFormValues, value: string) => void;
}

/** A `TextField` for one of the form's values, which tells the form which one changed. */
function ValueField({
	value: key,
	values,
	onChange,
	...field
}: Omit<TextFieldProps, "value" | "onChange"> & {
	readonly value: keyof ShortLinkFormValues;
	readonly values: ShortLinkFormValues;
	readonly onChange: FieldsProps["onChange"];
}) {
	const change = useCallback(
		(text: string) => {
			onChange(key, text);
		},
		[key, onChange],
	);
	return <TextField {...field} value={values[key]} onChange={change} />;
}

/** Folded under "Kanpaina": the three UTM fields, open when one has a value or was refused. */
function CampaignFields({ state, values, onChange }: FieldsProps) {
	const open =
		CAMPAIGN_FIELDS.some((key) => values[key] !== "") ||
		(state.status === "invalid" && CAMPAIGN_FIELDS.some((key) => key === state.field));
	return (
		<Disclosure title={m.dashboard_links_form_campaign_title()} defaultOpen={open}>
			<p className="m-0 text-small text-ink-muted">
				{m.dashboard_links_form_campaign_lead()}
			</p>
			<div className="grid gap-space-5 sm:grid-cols-3">
				{CAMPAIGN_FIELDS.map((key) => (
					<ValueField
						key={key}
						id={`campaign-${key}`}
						name={LINK_FORM_FIELDS[key]}
						label={CAMPAIGN_LABELS[key]()}
						placeholder={CAMPAIGN_PLACEHOLDERS[key]}
						hint={LINK_FORM_FIELDS[key]}
						error={errorFor(state, key)}
						value={key}
						values={values}
						onChange={onChange}
					/>
				))}
			</div>
		</Disclosure>
	);
}

/**
 * The form's fields: where the link leads, the code after `kode.eus/k/` (only to create: a code
 * never changes), an optional title and the folded campaign. Each refused field says why under it.
 */
export function ShortLinkFields({
	withCode,
	...props
}: FieldsProps & { readonly withCode: boolean }) {
	const { state, values, onChange } = props;
	return (
		<>
			<ValueField
				id="destination"
				name={LINK_FORM_FIELDS.destination}
				label={m.dashboard_links_form_destination_label()}
				prefix="https://"
				inputMode="url"
				autoComplete="url"
				placeholder={m.dashboard_links_form_destination_placeholder()}
				hint={m.dashboard_links_form_destination_hint()}
				error={errorFor(state, "destination")}
				value="destination"
				values={values}
				onChange={onChange}
			/>
			{withCode && (
				<ValueField
					id="code"
					name={LINK_FORM_FIELDS.code}
					label={m.dashboard_links_form_code_label()}
					prefix={SHORT_LINK_PREFIX}
					hint={m.dashboard_links_form_code_hint()}
					error={errorFor(state, "code")}
					value="code"
					values={values}
					onChange={onChange}
				/>
			)}
			<ValueField
				id="title"
				name={LINK_FORM_FIELDS.title}
				label={m.dashboard_links_form_title_label()}
				optional
				placeholder={m.dashboard_links_form_title_placeholder()}
				hint={m.dashboard_links_form_title_hint()}
				error={errorFor(state, "title")}
				value="title"
				values={values}
				onChange={onChange}
			/>
			<CampaignFields {...props} />
		</>
	);
}

/** The note above the edit form: where the short link leads changes as soon as it is saved. */
export function EditNote({ code }: { readonly code: string }) {
	return (
		<p className="m-0 flex items-start gap-2.5 rounded-[18px] border-firm border-line-strong bg-surface-raised px-3.5 py-3 text-small text-ink">
			<Icon name="link" size={20} />
			<span>
				{m.dashboard_links_form_edit_note({ address: `${SHORT_LINK_PREFIX}${code}` })}
			</span>
		</p>
	);
}

/** "Sortu laburdura" and "Utzi" to create, "Gorde aldaketak" to edit. */
export function FormButtons({
	creating,
	leaving,
	submitLabel,
	cancelHref,
	cancelLabel,
}: {
	readonly creating: boolean;
	/** What the create button says; the default makes a Laburdura. */
	readonly submitLabel?: string | undefined;
	/** Where the cancel button goes back to; the links list by default. */
	readonly cancelHref?: string | undefined;
	/** What the cancel button says; "Ezeztatu" by default. */
	readonly cancelLabel?: string | undefined;
	/** The post answered with the link's page, which is loading. */
	readonly leaving: boolean;
}) {
	return (
		<div className="flex flex-wrap items-center gap-3">
			{creating ? (
				<>
					<SubmitButton leaving={leaving}>
						{submitLabel ?? m.dashboard_links_form_create_submit()}
					</SubmitButton>
					<Button variant="outline" href={cancelHref ?? LINKS_PAGE}>
						{cancelLabel ?? m.dashboard_links_form_cancel()}
					</Button>
				</>
			) : (
				<SubmitButton leaving={leaving}>
					{m.dashboard_links_form_edit_submit()}
				</SubmitButton>
			)}
		</div>
	);
}
