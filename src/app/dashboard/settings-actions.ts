"use server";

import { CompleteEmailChange } from "@/accounts/application/complete-email-change";
import { CompleteReauthentication } from "@/accounts/application/complete-reauthentication";
import { RequestEmailChange } from "@/accounts/application/request-email-change";
import { StartReauthentication } from "@/accounts/application/start-reauthentication";
import {
	type EmailChangeAnswer,
	handleEmailChangeCode,
	handleEmailChangeRequest,
	handleReauthenticationCode,
	handleStartReauthentication,
	type StartCheckAnswer,
} from "@/accounts/infrastructure/web/settings-handlers";
import type { CodeFormState, Redirect } from "@/accounts/infrastructure/web/sign-in-handlers";
import { runWithContext } from "@/shared/observability";

import { requestContainer } from "./container";
import { follow } from "./follow-redirect";
import { handlerContext } from "./request-context";

// The Server Actions the settings page's sensitive actions post to, as `sign-in-actions.ts` does
// for signing in: each runs its handler in a fresh log context and goes where it says.

/** The settings row's button for changing the address: the check, then the new-address page. */
export async function startEmailChange(_previous: StartCheckAnswer): Promise<StartCheckAnswer> {
	const result = await runWithContext(
		async () =>
			await handleStartReauthentication(
				requestContainer().get(StartReauthentication),
				"helbidea",
				await handlerContext(),
			),
	);
	return await follow(result);
}

export async function completeReauthentication(
	_previous: CodeFormState | Redirect<"passed" | "signed-out">,
	form: FormData,
): Promise<CodeFormState | Redirect<"passed" | "signed-out">> {
	const result = await runWithContext(
		async () =>
			await handleReauthenticationCode(
				requestContainer().get(CompleteReauthentication),
				form,
				await handlerContext(),
			),
	);
	return await follow(result);
}

export async function requestEmailChange(
	_previous: EmailChangeAnswer,
	form: FormData,
): Promise<EmailChangeAnswer> {
	const result = await runWithContext(
		async () =>
			await handleEmailChangeRequest(
				requestContainer().get(RequestEmailChange),
				form,
				await handlerContext(),
			),
	);
	return await follow(result);
}

export async function completeEmailChange(
	_previous: CodeFormState | Redirect<"changed" | "signed-out">,
	form: FormData,
): Promise<CodeFormState | Redirect<"changed" | "signed-out">> {
	const result = await runWithContext(
		async () =>
			await handleEmailChangeCode(
				requestContainer().get(CompleteEmailChange),
				form,
				await handlerContext(),
			),
	);
	return await follow(result);
}
