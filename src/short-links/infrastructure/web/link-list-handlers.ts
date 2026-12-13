import { isAppHostRequest } from "@/shared/routing/same-origin";

import type { CreateShortLink } from "../../application/create-short-link";
import type { PauseShortLink } from "../../application/pause-short-link";
import type { ResumeShortLink } from "../../application/resume-short-link";
import { CREATED_LINK_PARAM, LINKS_PAGE } from "./paths";

// What the dashboard's list of short links posts to, behind its Server Actions: pasting a
// destination, and pausing or resuming a link from its card's menu. The action around a handler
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

/** What the paste field shows after a post: what was typed, and what went wrong. */
export interface PasteFormState {
	readonly status:
		| "idle"
		| "invalid-destination"
		| "unsupported-scheme"
		| "too-long"
		| "loop"
		| "refused";
	readonly destination: string;
}

/**
 * What pasting answers: the list, which names the new link, or the field again. `signed-out` is the
 * action's, which reads the session before the handler runs.
 */
export type PasteAnswer = PasteFormState | PageRedirect<"created" | "signed-out">;

/** What pausing or resuming answers: back to the list, or refused; `signed-out` is the action's. */
export type StatusChangeAnswer<Status extends string> =
	| PageRedirect<Status | "not-found" | "signed-out">
	| { readonly status: "idle" | "refused" };

/** A Server Action as a form's `useActionState` calls it. */
export type FormAction<Answer> = (previous: Answer, form: FormData) => Promise<Answer>;

function field(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === "string" ? value : "";
}

/** Whether a state-changing request came from a page on the app host: every handler asks first. */
function fromAppHost({ headers, appHost }: ShortLinkRequest): boolean {
	return isAppHostRequest({ origin: headers.get("origin"), host: headers.get("host"), appHost });
}

/**
 * Creates a link to the pasted destination under a random code, then goes back to the list, which
 * names the new link. Only the destination can be wrong, and the field shows why, with what was typed.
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
		const query = new URLSearchParams({ [CREATED_LINK_PARAM]: result.code });
		return { status: "created", redirectTo: `${LINKS_PAGE}?${query.toString()}` };
	}
	if (result.field !== "destination") {
		// A paste sends no code, title or campaign, so nothing else can be refused.
		throw new Error(`A paste was refused for its ${result.field}`);
	}
	return { status: result.reason, destination };
}

/** Pauses the account's link the menu names, and goes back to the list. */
export async function handlePause(
	useCase: Pick<PauseShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<StatusChangeAnswer<"paused">> {
	if (!fromAppHost(request)) {
		return { status: "refused" };
	}
	const result = await useCase.execute({
		accountId: request.accountId,
		code: field(form, LINK_CODE_FIELD),
	});
	return { status: result.status, redirectTo: LINKS_PAGE };
}

/** Resumes the account's link the menu names, and goes back to the list. */
export async function handleResume(
	useCase: Pick<ResumeShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<StatusChangeAnswer<"resumed">> {
	if (!fromAppHost(request)) {
		return { status: "refused" };
	}
	const result = await useCase.execute({
		accountId: request.accountId,
		code: field(form, LINK_CODE_FIELD),
	});
	return { status: result.status, redirectTo: LINKS_PAGE };
}
