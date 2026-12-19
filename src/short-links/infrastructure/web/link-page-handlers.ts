import type {
	CreateShortLink,
	CreateShortLinkInvalid,
	CreateShortLinkLimit,
} from "../../application/create-short-link";
import type { DeleteShortLink } from "../../application/delete-short-link";
import type { EditShortLink } from "../../application/edit-short-link";
import {
	fromAppHost,
	field,
	LINK_CODE_FIELD,
	type PageRedirect,
	type ShortLinkRequest,
} from "./link-list-handlers";
import { DELETED_LINK_PARAM, LINKS_PAGE, linkPagePath } from "./paths";

// What a link's own pages post to, behind their Server Actions: the full form that creates a link,
// the Laburdura tab's form that edits one, and the confirmation that deletes one. As the list's
// handlers, each gets the signed-in account and the request's headers as plain interfaces.

/** What the full form holds, as typed. */
export interface ShortLinkFormValues {
	readonly destination: string;
	/** The code the person chose; empty for a random one. Not posted when editing. */
	readonly code: string;
	readonly title: string;
	readonly source: string;
	readonly medium: string;
	readonly campaign: string;
}

/** The form's fields by what they hold, and the hidden one with the code the form proposed. */
export const LINK_FORM_FIELDS = {
	destination: "destination",
	code: "code",
	proposedCode: "proposed-code",
	title: "title",
	source: "utm_source",
	medium: "utm_medium",
	campaign: "utm_campaign",
} as const;

/**
 * What the form shows after a post: what was typed and, when a field was refused, which one and
 * why, or which limit the account has reached. `refused` is a post from outside the app host.
 */
export type ShortLinkFormState =
	| { readonly status: "idle" | "refused"; readonly values: ShortLinkFormValues }
	| ({
			readonly status: "invalid";
			readonly values: ShortLinkFormValues;
	  } & CreateShortLinkInvalid)
	| {
			readonly status: "limited";
			readonly reason: CreateShortLinkLimit;
			readonly values: ShortLinkFormValues;
	  };

/**
 * What posting the full form answers: the form again, or a page to go to. Creating opens the new
 * link's page; editing shows the link's page again, or the 404 page for a link the account doesn't
 * own; `signed-out` is the action's, which reads the session first.
 */
export type ShortLinkFormAnswer =
	| ShortLinkFormState
	| PageRedirect<"created" | "edited" | "not-found" | "signed-out">;

/** Deleting answers the list, or refused; `signed-out` is the action's. */
export type DeleteAnswer =
	| PageRedirect<"deleted" | "not-found" | "signed-out">
	| { readonly status: "idle" | "refused" };

/** The form's fields as posted. */
function valuesOf(form: FormData): ShortLinkFormValues {
	return {
		destination: field(form, LINK_FORM_FIELDS.destination),
		code: field(form, LINK_FORM_FIELDS.code),
		title: field(form, LINK_FORM_FIELDS.title),
		source: field(form, LINK_FORM_FIELDS.source),
		medium: field(form, LINK_FORM_FIELDS.medium),
		campaign: field(form, LINK_FORM_FIELDS.campaign),
	};
}

/** The details a use case takes, from the form's values. */
function detailsOf({ destination, title, source, medium, campaign }: ShortLinkFormValues) {
	return { destination, title, source, medium, campaign };
}

/**
 * Creates a link from the full form, under the code typed or a random one, and opens its page,
 * which says it was created. A
 * refused field comes back with everything typed, so the form shows it under that field.
 */
export async function handleCreate(
	useCase: Pick<CreateShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<ShortLinkFormAnswer> {
	const values = valuesOf(form);
	if (!fromAppHost(request)) {
		return { status: "refused", values };
	}
	const result = await useCase.execute({
		accountId: request.accountId,
		...detailsOf(values),
		code: values.code,
		proposedCode: field(form, LINK_FORM_FIELDS.proposedCode),
	});
	if (result.status === "created") {
		return { status: "created", redirectTo: linkPagePath(result.code, "created") };
	}
	return { ...result, values };
}

/**
 * Changes where the account's link leads, its title and its campaign, then shows its page again,
 * saying so. Another account's link, or an unknown code, goes to its page, which isn't found.
 */
export async function handleEdit(
	useCase: Pick<EditShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<ShortLinkFormAnswer> {
	const code = field(form, LINK_CODE_FIELD);
	const values = { ...valuesOf(form), code };
	if (!fromAppHost(request)) {
		return { status: "refused", values };
	}
	const result = await useCase.execute({
		accountId: request.accountId,
		code,
		...detailsOf(values),
	});
	if (result.status === "edited") {
		return { status: "edited", redirectTo: linkPagePath(result.code, "saved") };
	}
	if (result.status === "not-found") {
		return { status: "not-found", redirectTo: linkPagePath(code) };
	}
	return { ...result, values };
}

/** Deletes the account's link for good, and goes back to the list, which says so. */
export async function handleDelete(
	useCase: Pick<DeleteShortLink, "execute">,
	form: FormData,
	request: ShortLinkRequest,
): Promise<DeleteAnswer> {
	if (!fromAppHost(request)) {
		return { status: "refused" };
	}
	const result = await useCase.execute({
		accountId: request.accountId,
		code: field(form, LINK_CODE_FIELD),
	});
	if (result.status === "deleted") {
		const query = new URLSearchParams({ [DELETED_LINK_PARAM]: "1" });
		return { status: "deleted", redirectTo: `${LINKS_PAGE}?${query.toString()}` };
	}
	return { status: "not-found", redirectTo: LINKS_PAGE };
}
