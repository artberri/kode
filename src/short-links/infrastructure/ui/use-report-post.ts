import { useActionState, useState } from "react";

import { BotToken } from "@/shared/bot-check/bot-token";

import { REPORT_FIELDS, type ReportFormState } from "../web/report-handler";

/** How long a post waits for the bot check's challenge, including a click Cloudflare asks for. */
const TOKEN_WAIT_MS = 30_000;

type ReportAction = (previous: ReportFormState, form: FormData) => Promise<ReportFormState>;

/**
 * What the report form posts and what it got back: the Server Action, run after the bot check's
 * token and the description, which the text area doesn't post itself, are added to the form.
 */
export function useReportPost(action: ReportAction, initialAddress: string, description: string) {
	const [token] = useState(() => new BotToken());
	const initial: ReportFormState = {
		status: "idle",
		address: initialAddress,
		reason: "",
		description: "",
	};
	const [state, formAction] = useActionState(
		async (previous: ReportFormState, form: FormData) => {
			await token.addTo(form, TOKEN_WAIT_MS);
			form.set(REPORT_FIELDS.description, description);
			return await action(previous, form);
		},
		initial,
	);
	return { token, state, formAction };
}
