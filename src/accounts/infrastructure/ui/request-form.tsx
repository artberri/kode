"use client";

import { useActionState, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/notice";
import { TextField } from "@/shared/ui/text-field";

import type { Redirect, RequestFormState } from "../web/sign-in-handlers";
import { useFullPageRedirect } from "./use-full-page-redirect";

export interface RequestFormProps {
	/** Which form it is: they differ only in their button. */
	readonly kind: "sign-up" | "sign-in";
	/** The Server Action it posts to. */
	readonly action: (
		previous: RequestFormState | Redirect<"sent">,
		form: FormData,
	) => Promise<RequestFormState | Redirect<"sent">>;
}

const INITIAL: RequestFormState | Redirect<"sent"> = { status: "idle", email: "" };

/**
 * The sign-up or sign-in form: an email address, and the button that emails a code to it. It says
 * the same whatever the address's account state; only a bad address or a failed send show here.
 * `noValidate` leaves the checks to the server, whose messages are in Basque.
 */
export function RequestForm({ kind, action }: RequestFormProps) {
	const [state, formAction] = useActionState(action, INITIAL);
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
			{state.status === "send-failed" && (
				<Notice tone="error">{m.dashboard_email_send_failed()}</Notice>
			)}
			<Button type="submit" size="lg" block>
				{kind === "sign-up" ? m.dashboard_sign_up_submit() : m.dashboard_sign_in_submit()}
			</Button>
		</form>
	);
}
