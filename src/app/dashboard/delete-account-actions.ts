"use server";

// oxlint-disable import/max-dependencies -- it wires the check's and the deletion's use cases to their handlers, the request and the redirect to the site, one import each

import { redirect } from "next/navigation";

import { CurrentSession } from "@/accounts/application/current-session";
import { DeleteAccount } from "@/accounts/application/delete-account";
import { StartReauthentication } from "@/accounts/application/start-reauthentication";
import { handleDeleteAccount } from "@/accounts/infrastructure/web/session-handlers";
import {
	type DeleteAccountAnswer,
	handleStartReauthentication,
	type StartCheckAnswer,
} from "@/accounts/infrastructure/web/settings-handlers";
import { runWithContext } from "@/shared/observability";
import { siteHomeFor } from "@/shared/routing/host-routing";

import { requestContainer } from "./container";
import { follow } from "./follow-redirect";
import { handlerContext } from "./request-context";

// The Server Actions that delete the account from the settings page, as `settings-actions.ts` has
// the email change's: each runs its handler in a fresh log context and goes where it says.

/** The settings row's button for deleting the account: the check, then the delete page. */
export async function startAccountDeletion(_previous: StartCheckAnswer): Promise<StartCheckAnswer> {
	const result = await runWithContext(
		async () =>
			await handleStartReauthentication(
				requestContainer().get(StartReauthentication),
				"ezabatu",
				await handlerContext(),
			),
	);
	return await follow(result);
}

/**
 * The delete form: deletes the account, then goes to the site's home page. That redirect is
 * Next.js's own, even for a form posted with JavaScript: clearing the session cookie makes Next.js
 * render the delete page again in the same response, and the page would send the signed-out
 * browser to sign in first. The site is another origin, so the browser loads it in full, and the
 * app host's rewrite (docs/FOOTGUNS.md) can't get in the way.
 */
export async function deleteAccount(
	_previous: DeleteAccountAnswer,
	form: FormData,
): Promise<DeleteAccountAnswer> {
	const result = await runWithContext(async () => {
		const container = requestContainer();
		return await handleDeleteAccount(
			{
				currentSession: container.get(CurrentSession),
				deleteAccount: container.get(DeleteAccount),
			},
			form,
			siteHomeFor(process.env.NODE_ENV === "development", process.env["PORT"]),
			await handlerContext(),
		);
	});
	if (result.status === "deleted") {
		redirect(result.redirectTo);
	}
	return await follow(result);
}
