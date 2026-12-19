import { isAppHostRequest } from "@/shared/routing/same-origin";

import type { CreateShortLink } from "../../application/create-short-link";
import type { PauseShortLink } from "../../application/pause-short-link";
import type { ResumeShortLink } from "../../application/resume-short-link";
import { LINKS_PAGE, linkPagePath } from "./paths";

// What the dashboard's list of short links posts to, behind its Server Actions: pasting a
// destination, and pausing or resuming a link from its card's menu or its page. The action around a handler
// reads the signed-in account first, so a handler gets its id with the request's headers as a
// plain interface, and tests drive it with fakes.

/** The request's headers, as `headers()` from `next/headers` gives them. */
export interface RequestHeaders {
	get(name: string): string | null;
}

/** What a handler needs from the request it runs in. */
export interface ShortLinkRequest {
	/** The signed-in account, which the action has read from the session. */
	readonly accountId: string;
	readonly headers: RequestHeaders;
	/** The app host's name, without a port: `appHostFor(isDev)`. */
	readonly appHost: string;
}

/** An answer that sends the browser to another page. */
export interface PageRedirect<Status extends string> {
	readonly status: Status;
	readonly redirectTo: string;
}

/** The paste field's input. */
export const PASTE_FIELD = "destination";
/** The hidden field that names the link a card's menu acts on. */
export const LINK_CODE_FIELD = "code";
/** The hidden field that sends a pause or resume back to the link's page (`link`) rather than the list. */
export const BACK_FIELD = "back";

/** What the paste field shows after a post: what was typed, and what went wrong. */
export interface PasteFormState {
	readonly status:
		| "idle"
		| "invalid-destination"
		| "unsupported-scheme"
		| "too-long"
		| "loop"
		| "ip-address"
		| "other-shortener"
		| "unsafe-destination"
		| "daily-limit"
		| "total-limit"
		| "refused";
	readonly destination: string;
}

/**
 * What pasting answers: the new link's page, or the field again. `signed-out` is the
 * action's, which reads the session before the handler runs.
 */
export type PasteAnswer = PasteFormState | PageRedirect<"created" | "signed-out">;

/**
 * What pausing or resuming answers: back to the list or the link's page, or refused; `blocked`
 * says the link can't change status, and `signed-out` is the action's.
 */
export type StatusChangeAnswer<Status extends string> =
	| PageRedirect<Status | "blocked" | "not-found" | "signed-out">
	| { readonly status: "idle" | "refused" };

/** A Server Action as a form's `useActionState` calls it. */
export type FormAction<Answer> = (previous: Answer, form: FormData) => Promise<Answer>;

/** A form field's text; empty when it is missing or a file. */
export function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === "string" ? value : "";
}

/** Whether a state-changing request came from a page on the app host: every handler asks first. */
export function fromAppHost({ headers, appHost }: ShortLinkRequest): boolean {
	return isAppHostRequest({ origin: headers.get("origin"), host: headers.get("host"), appHost });
}

/**
 * Creates a link to the pasted destination under a random code, then opens its page, which says
 * it was created. Only the destination can be wrong, and the field shows why, with what was typed.
 */
export async function handlePaste(
	useCase: Pick<CreateShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<PasteAnswer> {
	const destination = field(form, PASTE_FIELD);
	if (!fromAppHost(request)) {
		return { status: "refused", destination };
	}
	const result = await useCase.execute({ accountId: request.accountId, destination });
	if (result.status === "created") {
		return { status: "created", redirectTo: linkPagePath(result.code, "created") };
	}
	if (result.status === "limited") {
		return { status: result.reason, destination };
	}
	if (result.field !== "destination") {
		// A paste sends no code, title or campaign, so nothing else can be refused.
		throw new Error(`A paste was refused for its ${result.field}`);
	}
	return { status: result.reason, destination };
}

/** Where a pause or resume goes back to: the link's page when it was posted there, else the list. */
function backTo(form: FormData, code: string): string {
	return field(form, BACK_FIELD) === "link" ? linkPagePath(code) : LINKS_PAGE;
}

/** Pauses the account's link the form names, and goes back to where it was posted from. */
export async function handlePause(
	useCase: Pick<PauseShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<StatusChangeAnswer<"paused">> {
	if (!fromAppHost(request)) {
		return { status: "refused" };
	}
	const code = field(form, LINK_CODE_FIELD);
	const result = await useCase.execute({ accountId: request.accountId, code });
	return {
		status: result.status,
		redirectTo: result.status === "not-found" ? LINKS_PAGE : backTo(form, code),
	};
}

/** Resumes the account's link the form names, and goes back to where it was posted from. */
export async function handleResume(
	useCase: Pick<ResumeShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<StatusChangeAnswer<"resumed">> {
	if (!fromAppHost(request)) {
		return { status: "refused" };
	}
	const code = field(form, LINK_CODE_FIELD);
	const result = await useCase.execute({ accountId: request.accountId, code });
	return {
		status: result.status,
		redirectTo: result.status === "not-found" ? LINKS_PAGE : backTo(form, code),
	};
}
