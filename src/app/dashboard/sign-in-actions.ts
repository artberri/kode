"use server";

import { CompleteChallengeByCode } from "@/accounts/application/complete-challenge-by-code";
import { RequestSignIn } from "@/accounts/application/request-sign-in";
import { RequestSignUp } from "@/accounts/application/request-sign-up";
import {
	type CodeFormState,
	handleCode,
	handleRequest,
	type Redirect,
	type RequestFormState,
} from "@/accounts/infrastructure/web/sign-in-handlers";
import { runWithContext } from "@/shared/observability";

import { requestContainer } from "./container";
import { follow } from "./follow-redirect";
import { handlerContext } from "./request-context";

// The Server Actions the sign-up, sign-in and code forms post to: each runs its handler in a fresh
// log context with this request's container and cookies, and goes where the handler says.

export async function requestSignUp(
	_previous: RequestFormState | Redirect<"sent">,
	form: FormData,
): Promise<RequestFormState | Redirect<"sent">> {
	const result = await runWithContext(
		async () =>
			await handleRequest(
				requestContainer().get(RequestSignUp),
				form,
				await handlerContext(),
			),
	);
	return await follow(result);
}

export async function requestSignIn(
	_previous: RequestFormState | Redirect<"sent">,
	form: FormData,
): Promise<RequestFormState | Redirect<"sent">> {
	const result = await runWithContext(
		async () =>
			await handleRequest(
				requestContainer().get(RequestSignIn),
				form,
				await handlerContext(),
			),
	);
	return await follow(result);
}

export async function completeByCode(
	_previous: CodeFormState | Redirect<"signed-in">,
	form: FormData,
): Promise<CodeFormState | Redirect<"signed-in">> {
	const result = await runWithContext(
		async () =>
			await handleCode(
				requestContainer().get(CompleteChallengeByCode),
				form,
				await handlerContext(),
			),
	);
	return await follow(result);
}
