"use server";

// oxlint-disable import/max-dependencies -- it wires the session check and every short-link command to its handler, the request and the redirect, one import each

import { headers } from "next/headers";

import { CurrentSession } from "@/accounts/application/current-session";
import { guardDashboard } from "@/accounts/infrastructure/web/session-handlers";
import { SaveLinkQrDesign } from "@/qr-code/application/save-link-qr-design";
import { m } from "@/shared/i18n/paraglide/messages";
import { Logger } from "@/shared/observability";
import { runWithContext } from "@/shared/observability";
import { appHostFor } from "@/shared/routing/host-routing";
import { CreateShortLink } from "@/short-links/application/create-short-link";
import { DeleteShortLink } from "@/short-links/application/delete-short-link";
import { EditShortLink } from "@/short-links/application/edit-short-link";
import { PauseShortLink } from "@/short-links/application/pause-short-link";
import { ResumeShortLink } from "@/short-links/application/resume-short-link";
import {
	handlePaste,
	handlePause,
	handleResume,
	type PageRedirect,
	type PasteAnswer,
	type ShortLinkRequest,
	type StatusChangeAnswer,
} from "@/short-links/infrastructure/web/link-list-handlers";
import {
	type DeleteAnswer,
	handleCreate,
	handleDelete,
	handleEdit,
	type ShortLinkFormAnswer,
} from "@/short-links/infrastructure/web/link-page-handlers";

import { requestContainer } from "./container";
import { handleCreateQrCode } from "./create-qr-code-handler";
import { follow } from "./follow-redirect";
import { cookieJar } from "./request-context";

// The Server Actions the links list and a link's pages post to. Each reads the signed-in account first: a signed-out
// browser goes to the sign-in page the way the handlers' answers go anywhere, never through
// `redirect()` (docs/FOOTGUNS.md). Then it runs its handler in a fresh log context.

/** The request as a short-links handler needs it, or where a signed-out browser goes. */
async function shortLinkRequest(): Promise<ShortLinkRequest | PageRedirect<"signed-out">> {
	const guard = await guardDashboard(requestContainer().get(CurrentSession), await cookieJar());
	if (guard.status === "signed-out") {
		return guard;
	}
	return {
		accountId: guard.session.accountId,
		headers: await headers(),
		appHost: appHostFor(process.env.NODE_ENV === "development"),
	};
}

/** Runs a handler for the signed-in account, then goes where it says. */
async function asSignedIn<Answer extends object>(
	handle: (request: ShortLinkRequest) => Promise<Answer>,
): Promise<Answer | PageRedirect<"signed-out">> {
	const result = await runWithContext(async () => {
		const request = await shortLinkRequest();
		return "redirectTo" in request ? request : await handle(request);
	});
	return await follow(result);
}

/** The paste field: creates a link under a random code, then opens its page. */
export async function pasteShortLink(_previous: PasteAnswer, form: FormData): Promise<PasteAnswer> {
	return await asSignedIn(
		async (request) =>
			await handlePaste(requestContainer().get(CreateShortLink), form, request),
	);
}

/** The full form: creates a link under the code typed, then opens its page. */
export async function createShortLink(
	_previous: ShortLinkFormAnswer,
	form: FormData,
): Promise<ShortLinkFormAnswer> {
	return await asSignedIn(
		async (request) =>
			await handleCreate(requestContainer().get(CreateShortLink), form, request),
	);
}

/** "Sortu QR kodea": the full form, which also saves the link's default design and opens its QR kodea tab. */
export async function createQrCode(
	_previous: ShortLinkFormAnswer,
	form: FormData,
): Promise<ShortLinkFormAnswer> {
	return await asSignedIn(async (request) => {
		const container = requestContainer();
		return await handleCreateQrCode(
			{
				createShortLink: container.get(CreateShortLink),
				saveLinkQrDesign: container.get(SaveLinkQrDesign),
				logger: container.get(Logger),
				frameText: m.generator_design_frame_text_default(),
			},
			form,
			request,
		);
	});
}

/** The Laburdura tab's form: changes where the link leads, its title and its campaign. */
export async function editShortLink(
	_previous: ShortLinkFormAnswer,
	form: FormData,
): Promise<ShortLinkFormAnswer> {
	return await asSignedIn(
		async (request) => await handleEdit(requestContainer().get(EditShortLink), form, request),
	);
}

/** The confirmation's "Ezabatu betiko". */
export async function deleteShortLink(
	_previous: DeleteAnswer,
	form: FormData,
): Promise<DeleteAnswer> {
	return await asSignedIn(
		async (request) =>
			await handleDelete(requestContainer().get(DeleteShortLink), form, request),
	);
}

/** Eten, from a card's menu or a link's page. */
export async function pauseShortLink(
	_previous: StatusChangeAnswer<"paused">,
	form: FormData,
): Promise<StatusChangeAnswer<"paused">> {
	return await asSignedIn(
		async (request) => await handlePause(requestContainer().get(PauseShortLink), form, request),
	);
}

/** Aktibatu, from a card's menu or a link's page. */
export async function resumeShortLink(
	_previous: StatusChangeAnswer<"resumed">,
	form: FormData,
): Promise<StatusChangeAnswer<"resumed">> {
	return await asSignedIn(
		async (request) =>
			await handleResume(requestContainer().get(ResumeShortLink), form, request),
	);
}
