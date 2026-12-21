"use client";

import { useActionState, useCallback, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Notice } from "@/shared/ui/notice";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import type { ShortLinkView } from "../../application/short-link-view";
import { type FormAction, LINK_CODE_FIELD } from "../web/link-list-handlers";
import {
	LINK_FORM_FIELDS,
	type ShortLinkFormAnswer,
	type ShortLinkFormState,
	type ShortLinkFormValues,
} from "../web/link-page-handlers";
import { EditNote, FormButtons, ShortLinkFields } from "./short-link-form-parts";

export type ShortLinkFormProps = {
	/** The Server Action that creates or saves the link. */
	readonly action: FormAction<ShortLinkFormAnswer>;
} & (
	| {
			readonly mode: "create";
			/** A random code, already in the code field, which the person may change. */
			readonly proposedCode: string;
			/** What the create button says, when it isn't "Sortu laburdura". */
			readonly submitLabel?: string | undefined;
			/** Where the cancel button goes back to, when it isn't the links list. */
			readonly cancelHref?: string | undefined;
			/** What the cancel button says, when it isn't "Ezeztatu". */
			readonly cancelLabel?: string | undefined;
	  }
	| { readonly mode: "edit"; readonly link: ShortLinkView }
);

/**
 * What the person sees in the destination field: the "https://" chip stands for the scheme, so a
 * stored or pasted link drops it. Another scheme stays, for the server to judge.
 */
function shownDestination(destination: string): string {
	return destination.trimStart().replace(/^https:\/\//iu, "");
}

/** What the form says above its fields when the account has reached a limit. */
const LIMITS: {
	readonly [Reason in Extract<ShortLinkFormState, { status: "limited" }>["reason"]]: () => string;
} = {
	"daily-limit": m.dashboard_links_limit_daily,
	"total-limit": m.dashboard_links_limit_total,
};

/** The form's first state: the proposed code to create, the link's details to edit. */
function initialState(props: ShortLinkFormProps): ShortLinkFormState {
	if (props.mode === "create") {
		return {
			status: "idle",
			values: {
				destination: "",
				code: props.proposedCode,
				title: "",
				source: "",
				medium: "",
				campaign: "",
			},
		};
	}
	const { link } = props;
	return {
		status: "idle",
		values: {
			destination: shownDestination(link.destination),
			code: link.code,
			title: link.title ?? "",
			source: link.source ?? "",
			medium: link.medium ?? "",
			campaign: link.campaign ?? "",
		},
	};
}

/** The hidden fields: the code the form proposed, or the code of the link it edits. */
function HiddenFields(props: ShortLinkFormProps) {
	return props.mode === "edit" ? (
		<>
			<EditNote code={props.link.code} />
			<input type="hidden" name={LINK_CODE_FIELD} value={props.link.code} />
		</>
	) : (
		<input type="hidden" name={LINK_FORM_FIELDS.proposedCode} value={props.proposedCode} />
	);
}

/**
 * The full form of a short link, to create one or edit it. Each field the server refuses shows why
 * under it, keeping what was typed; a post from another site, or a limit reached, says so above the
 * fields. `noValidate`
 * leaves the checks to the server, whose messages are in Basque.
 */
export function ShortLinkForm(props: ShortLinkFormProps) {
	const [state, formAction] = useActionState(props.action, initialState(props));
	const leaving = useFullPageRedirect(state);
	const shown = "values" in state ? state : initialState(props);
	const [values, setValues] = useState<ShortLinkFormValues>(shown.values);
	// After a refused post, the fields show what the server got back, as they do without
	// JavaScript. One that leads to another page keeps them, until that page shows.
	const [answered, setAnswered] = useState(state);
	if (answered !== state) {
		setAnswered(state);
		if ("values" in state) {
			setValues(state.values);
		}
	}
	const change = useCallback((key: keyof ShortLinkFormValues, value: string) => {
		const typed = key === "destination" ? shownDestination(value) : value;
		setValues((previous) => ({ ...previous, [key]: typed }));
	}, []);
	return (
		<form action={formAction} noValidate className="m-0 flex flex-col gap-space-6">
			{shown.status === "refused" && (
				<Notice tone="error">{m.dashboard_links_form_refused()}</Notice>
			)}
			{shown.status === "limited" && <Notice tone="error">{LIMITS[shown.reason]()}</Notice>}
			<HiddenFields {...props} />
			<ShortLinkFields
				withCode={props.mode === "create"}
				state={shown}
				values={values}
				onChange={change}
			/>
			<FormButtons
				creating={props.mode === "create"}
				leaving={leaving}
				submitLabel={props.mode === "create" ? props.submitLabel : undefined}
				cancelHref={props.mode === "create" ? props.cancelHref : undefined}
				cancelLabel={props.mode === "create" ? props.cancelLabel : undefined}
			/>
		</form>
	);
}
