"use server";

// oxlint-disable import/max-dependencies -- it wires the session check and three use cases to their handlers, the request and the redirect, one import each

import { headers } from "next/headers";

import { CurrentSession } from "@/accounts/application/current-session";
import { guardDashboard } from "@/accounts/infrastructure/web/session-handlers";
import { runWithContext } from "@/shared/observability";
import { appHostFor } from "@/shared/routing/host-routing";
import { CreateShortLink } from "@/short-links/application/create-short-link";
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

import { requestContainer } from "./container";
import { follow } from "./follow-redirect";
import { cookieJar } from "./request-context";

// The Server Actions the links list posts to. Each reads the signed-in account first: a signed-out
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

/** The paste field: creates a link under a random code, then the list names it. */
export async function pasteShortLink(_previous: PasteAnswer, form: FormData): Promise<PasteAnswer> {
	return await asSignedIn(
		async (request) =>
			await handlePaste(requestContainer().get(CreateShortLink), form, request),
	);
}

/** A card menu's Eten. */
export async function pauseShortLink(
	_previous: StatusChangeAnswer<"paused">,
	form: FormData,
): Promise<StatusChangeAnswer<"paused">> {
	return await asSignedIn(
		async (request) => await handlePause(requestContainer().get(PauseShortLink), form, request),
	);
}

/** A card menu's Aktibatu. */
export async function resumeShortLink(
	_previous: StatusChangeAnswer<"resumed">,
	form: FormData,
): Promise<StatusChangeAnswer<"resumed">> {
	return await asSignedIn(
		async (request) =>
			await handleResume(requestContainer().get(ResumeShortLink), form, request),
	);
}
