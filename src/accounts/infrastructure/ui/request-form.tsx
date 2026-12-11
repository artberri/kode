"use client";

import { useActionState, useState } from "react";

import { BotToken } from "@/shared/bot-check/bot-token";
import { TurnstileWidget } from "@/shared/bot-check/turnstile-widget";
import { m } from "@/shared/i18n/paraglide/messages";
import { SubmitButton } from "@/shared/ui/submit-button";
import { TextField } from "@/shared/ui/text-field";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import type { Redirect, RequestFormState } from "../web/sign-in-handlers";
import { RequestNotice } from "./request-notice";
import { TermsCheckbox } from "./terms-checkbox";

/** What both forms take. */
interface CommonProps {
	/** The Server Action it posts to. */
	readonly action: (
		previous: RequestFormState | Redirect<"sent">,
		form: FormData,
	) => Promise<RequestFormState | Redirect<"sent">>;
	/** The Turnstile widget's site key, which the bot check needs (docs/decisions/0026). */
	readonly siteKey: string;
}

/** Which form it is: they differ in their button, and sign-up asks to accept the terms. */
export type RequestFormProps = CommonProps &
	(
		| { readonly kind: "sign-in" }
		| {
				readonly kind: "sign-up";
				/**
				 * The site's address (`siteHomeFor`), which the terms box links into: on the app host,
				 * a bare `/baldintzak` is the dashboard's.
				 */
				readonly siteHome: string;
		  }
	);

const INITIAL: RequestFormState | Redirect<"sent"> = { status: "idle", email: "" };

/** How long a post waits for the bot check's challenge, including a click Cloudflare asks for. */
const TOKEN_WAIT_MS = 30_000;

/**
 * The sign-up or sign-in form: an email address, on sign-up the box accepting the terms,
 * Turnstile's bot check, and the button that emails a code to it. It says
 * the same whatever the address's account state; only a bad address or a failed send show here.
 * `noValidate` leaves the checks to the server, whose messages are in Basque.
 */
export function RequestForm(props: RequestFormProps) {
	const { kind, action, siteKey } = props;
	const [token] = useState(() => new BotToken());
	const [state, formAction] = useActionState(
		async (previous: RequestFormState | Redirect<"sent">, form: FormData) => {
			await token.addTo(form, TOKEN_WAIT_MS);
			return await action(previous, form);
		},
		INITIAL,
	);
	const [email, setEmail] = useState("email" in state ? state.email : "");
	// Held here, as the address is, so a failed post doesn't untick it.
	const [termsAccepted, setTermsAccepted] = useState(false);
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
			{props.kind === "sign-up" && (
				<TermsCheckbox
					siteHome={props.siteHome}
					checked={termsAccepted}
					onChange={setTermsAccepted}
					refused={state.status === "terms-not-accepted"}
				/>
			)}
			<TurnstileWidget siteKey={siteKey} token={token} resetOn={state} />
			<RequestNotice status={state.status} />
			<SubmitButton size="lg" block>
				{kind === "sign-up" ? m.dashboard_sign_up_submit() : m.dashboard_sign_in_submit()}
			</SubmitButton>
		</form>
	);
}
