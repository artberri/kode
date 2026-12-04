"use server";

import { redirect } from "next/navigation";

import { CompleteChallengeByCode } from "@/accounts/application/complete-challenge-by-code";
import { RequestSignIn } from "@/accounts/application/request-sign-in";
import { RequestSignUp } from "@/accounts/application/request-sign-up";
import {
	type CodeFormState,
	handleCode,
	handleRequest,
	type RequestFormState,
} from "@/accounts/infrastructure/web/sign-in-handlers";
import { runWithContext } from "@/shared/observability";

import { requestContainer } from "./container";
import { handlerContext } from "./request-context";

// The Server Actions the sign-up, sign-in and code forms post to: each runs its handler in a fresh
// log context with this request's container and cookies, and redirects where the handler says.
// `redirect` throws, so it runs last.

export async function requestSignUp(
	_previous: RequestFormState,
	form: FormData,
): Promise<RequestFormState> {
	const result = await runWithContext(
		async () =>
			await handleRequest(
				requestContainer().get(RequestSignUp),
				form,
				await handlerContext(),
			),
	);
	if (result.status === "sent") {
		redirect(result.redirectTo);
	}
	return result;
}

export async function requestSignIn(
	_previous: RequestFormState,
	form: FormData,
): Promise<RequestFormState> {
	const result = await runWithContext(
		async () =>
			await handleRequest(
				requestContainer().get(RequestSignIn),
				form,
				await handlerContext(),
			),
	);
	if (result.status === "sent") {
		redirect(result.redirectTo);
	}
	return result;
}

export async function completeByCode(
	_previous: CodeFormState,
	form: FormData,
): Promise<CodeFormState> {
	const result = await runWithContext(
		async () =>
			await handleCode(
				requestContainer().get(CompleteChallengeByCode),
				form,
				await handlerContext(),
			),
	);
	if (result.status === "signed-in") {
		redirect(result.redirectTo);
	}
	return result;
}
