"use client";

import { useActionState, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/notice";
import { TextField } from "@/shared/ui/text-field";

import { BOT_TOKEN_FIELD } from "../web/form-fields";
import type { Redirect, RequestFormState } from "../web/sign-in-handlers";
import { BotToken } from "./bot-token";
import { TurnstileWidget } from "./turnstile-widget";
import { useFullPageRedirect } from "./use-full-page-redirect";

export interface RequestFormProps {
	/** Which form it is: they differ only in their button. */
	readonly kind: "sign-up" | "sign-in";
	/** The Server Action it posts to. */
	readonly action: (
		previous: RequestFormState | Redirect<"sent">,
		form: FormData,
	) => Promise<RequestFormState | Redirect<"sent">>;
	/** The Turnstile widget's site key, which the bot check needs (docs/decisions/0026). */
	readonly siteKey: string;
}

const INITIAL: RequestFormState | Redirect<"sent"> = { status: "idle", email: "" };

/** How long a post waits for the bot check's challenge, including a click Cloudflare asks for. */
const TOKEN_WAIT_MS = 30_000;

/**
 * The sign-up or sign-in form: an email address, Turnstile's bot check, and the button that emails
 * a code to it. It says
 * the same whatever the address's account state; only a bad address or a failed send show here.
 * `noValidate` leaves the checks to the server, whose messages are in Basque.
 */
export function RequestForm({ kind, action, siteKey }: RequestFormProps) {
	const [token] = useState(() => new BotToken());
	const [state, formAction] = useActionState(
		async (previous: RequestFormState | Redirect<"sent">, form: FormData) => {
			form.set(BOT_TOKEN_FIELD, await token.wait(TOKEN_WAIT_MS));
			return await action(previous, form);
		},
		INITIAL,
	);
	const [email, setEmail] = useState("email" in state ? state.email : "");
	useFullPageRedirect(state);
	return (
		<form action={formAction} noValidate className="flex flex-col gap-space-6">
			<TextField
				id="email"
				name="email"
				type="email"
				inputMode="email"
				autoComplete="email"
				label={m.dashboard_email_label()}
				placeholder={m.dashboard_email_placeholder()}
				value={email}
				onChange={setEmail}
				error={state.status === "invalid-email" ? m.dashboard_email_invalid() : undefined}
			/>
			<TurnstileWidget siteKey={siteKey} token={token} resetOn={state} />
			{state.status === "send-failed" && (
				<Notice tone="error">{m.dashboard_email_send_failed()}</Notice>
			)}
			{state.status === "bot-check-failed" && (
				<Notice tone="error">{m.dashboard_bot_check_failed()}</Notice>
			)}
			{state.status === "rate-limited" && (
				<Notice tone="error">{m.dashboard_rate_limited()}</Notice>
			)}
			<Button type="submit" size="lg" block>
				{kind === "sign-up" ? m.dashboard_sign_up_submit() : m.dashboard_sign_in_submit()}
			</Button>
		</form>
	);
}
