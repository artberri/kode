"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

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
import { handlerContext } from "./request-context";

// The Server Actions the sign-up, sign-in and code forms post to: each runs its handler in a fresh
// log context with this request's container and cookies, and goes where the handler says.

/**
 * Sends the browser where a handler says. A form posted with JavaScript (Next.js's `Next-Action`
 * header) gets the page back and loads it in full itself (`useFullPageRedirect`): a `redirect()`
 * would have Next.js fetch that page on the server, which can miss the app host's rewrite
 * (docs/FOOTGUNS.md). One posted without JavaScript gets a plain 303. `redirect` throws.
 */
async function follow<Result extends object>(result: Result): Promise<Result> {
	if (
		"redirectTo" in result &&
		typeof result.redirectTo === "string" &&
		!(await headers()).has("next-action")
	) {
		redirect(result.redirectTo);
	}
	return result;
}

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
