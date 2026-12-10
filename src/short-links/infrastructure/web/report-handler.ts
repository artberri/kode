import { BOT_TOKEN_FIELD } from "@/shared/bot-check/bot-token";
import { isSameOriginRequest } from "@/shared/routing/same-origin";

import type { ReportShortLink } from "../../application/report-short-link";

// What the report form at kode.eus/salatu posts to, behind its Server Action. The handler takes the
// request's headers as a plain interface, so tests drive it with fakes; the action around it only
// passes `headers()` in.

/** The request's headers, as `headers()` from `next/headers` gives them. */
export interface ReportRequestHeaders {
	get(name: string): string | null;
}

/** The form's fields, as it posts them. */
export const REPORT_FIELDS = {
	address: "address",
	reason: "reason",
	description: "description",
} as const;

/** What the form shows after a post: what was typed, and what went wrong or that it was sent. */
export interface ReportFormState {
	readonly status:
		| "idle"
		| "reported"
		| "invalid-address"
		| "invalid-reason"
		| "description-too-long"
		| "rate-limited"
		| "bot-check-failed"
		| "refused";
	readonly address: string;
	readonly reason: string;
	readonly description: string;
}

function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === "string" ? value : "";
}

/**
 * Sends a report. A post that didn't come from a page on the host it was sent to is refused before
 * anything is checked; the rest is the use case's answer, with what was typed, so the form keeps it.
 * The reporter's IP goes to the use case for its limit and bot check, and nowhere else.
 */
export async function handleReport(
	useCase: Pick<ReportShortLink, "execute">,
	form: FormData,
	headers: ReportRequestHeaders,
): Promise<ReportFormState> {
	const typed = {
		address: field(form, REPORT_FIELDS.address),
		reason: field(form, REPORT_FIELDS.reason),
		description: field(form, REPORT_FIELDS.description),
	};
	if (!isSameOriginRequest({ origin: headers.get("origin"), host: headers.get("host") })) {
		return { status: "refused", ...typed };
	}
	const ip = headers.get("cf-connecting-ip");
	const result = await useCase.execute({
		...typed,
		botToken: field(form, BOT_TOKEN_FIELD),
		...(ip === null ? {} : { ip }),
	});
	return { status: result.status, ...typed };
}
