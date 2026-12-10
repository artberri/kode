"use client";

import { useState } from "react";

import { TurnstileWidget } from "@/shared/bot-check/turnstile-widget";
import { m } from "@/shared/i18n/paraglide/messages";
import { SubmitButton } from "@/shared/ui/submit-button";

import type { ReportReason } from "../../domain/report-reason";
import type { ReportFormState } from "../web/report-handler";
import { Problem, Thanks } from "./report-notices";
import { ReportReasonChips } from "./report-reason-chips";
import { ReportAddressField, ReportDescriptionField } from "./report-text-fields";
import { useReportPost } from "./use-report-post";

interface ReportFormProps {
	/** The Server Action it posts to. */
	readonly action: (previous: ReportFormState, form: FormData) => Promise<ReportFormState>;
	/** The Turnstile widget's site key, which the bot check needs (docs/decisions/0026). */
	readonly siteKey: string;
	/** What the address field starts with: the code a paused or blocked page passes in `?k=`. */
	readonly initialAddress: string;
}

/**
 * The report form: the short link's address, a reason, an optional description and Turnstile's
 * bot check. The server's answer decides what shows: the thanks, or what is wrong, with what was
 * typed kept. `noValidate` leaves the checks to the server, whose messages are in Basque.
 */
export function ReportForm({ action, siteKey, initialAddress }: ReportFormProps) {
	const [address, setAddress] = useState(initialAddress);
	const [reason, setReason] = useState<ReportReason | "">("");
	const [description, setDescription] = useState("");
	const { token, state, formAction } = useReportPost(action, initialAddress, description);
	if (state.status === "reported") {
		return <Thanks />;
	}
	return (
		<form action={formAction} noValidate className="flex flex-col gap-space-6">
			<ReportAddressField value={address} onChange={setAddress} status={state.status} />
			<ReportReasonChips value={reason} onChange={setReason} />
			<ReportDescriptionField
				value={description}
				onChange={setDescription}
				status={state.status}
			/>
			<TurnstileWidget siteKey={siteKey} token={token} resetOn={state} />
			<Problem status={state.status} />
			<SubmitButton size="lg" block>
				{m.report_submit()}
			</SubmitButton>
		</form>
	);
}
