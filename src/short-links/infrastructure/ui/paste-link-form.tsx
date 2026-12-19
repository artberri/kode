"use client";

import { useActionState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { PasteField } from "@/shared/ui/paste-field";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import {
	type FormAction,
	PASTE_FIELD,
	type PasteAnswer,
	type PasteFormState,
} from "../web/link-list-handlers";

export interface PasteLinkFormProps {
	/** The Server Action that creates the link. */
	readonly action: FormAction<PasteAnswer>;
	/** `lg` when the list is empty and the field is all the page has. */
	readonly size?: "md" | "lg";
	/** Keeps the label for screen readers only, where the page's heading says what the field is for. */
	readonly labelHidden?: boolean;
}

const INITIAL: PasteFormState = { status: "idle", destination: "" };

/** What the field says about a destination it couldn't shorten. */
const ERRORS: Record<Exclude<PasteFormState["status"], "idle">, () => string> = {
	"invalid-destination": m.dashboard_links_destination_invalid,
	"unsupported-scheme": m.dashboard_links_destination_unsupported_scheme,
	"too-long": m.dashboard_links_destination_too_long,
	loop: m.dashboard_links_destination_loop,
	"ip-address": m.dashboard_links_destination_ip_address,
	"other-shortener": m.dashboard_links_destination_other_shortener,
	"unsafe-destination": m.dashboard_links_destination_unsafe,
	"daily-limit": m.dashboard_links_limit_daily,
	"total-limit": m.dashboard_links_limit_total,
	refused: m.dashboard_links_refused,
};

function errorFor(status: PasteFormState["status"]): string | undefined {
	return status === "idle" ? undefined : ERRORS[status]();
}

/**
 * Paste a long link and press "Laburtu": the link is made under a random code, and the list shows
 * it. A destination the server refuses comes back in the field, with why. `noValidate` leaves the
 * checks to the server, whose messages are in Basque.
 */
export function PasteLinkForm({ action, size = "md", labelHidden = false }: PasteLinkFormProps) {
	const [state, formAction] = useActionState(action, INITIAL);
	const leaving = useFullPageRedirect(state);
	const typed = "destination" in state ? state : INITIAL;
	return (
		<form action={formAction} noValidate className="m-0">
			<PasteField
				id="destination"
				name={PASTE_FIELD}
				label={m.dashboard_links_paste_label()}
				labelHidden={labelHidden}
				placeholder={m.dashboard_links_paste_placeholder()}
				submitLabel={m.dashboard_links_paste_submit()}
				size={size}
				defaultValue={typed.destination}
				error={errorFor(typed.status)}
				leaving={leaving}
			/>
		</form>
	);
}
