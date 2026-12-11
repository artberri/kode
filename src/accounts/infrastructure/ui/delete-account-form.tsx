"use client";

import { useActionState, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Notice } from "@/shared/ui/notice";
import { SubmitButton } from "@/shared/ui/submit-button";
import { TextField } from "@/shared/ui/text-field";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import type { DeleteAccountAnswer as Answer } from "../web/settings-handlers";

export interface DeleteAccountFormProps {
	/** The Server Action it posts to. */
	readonly action: (previous: Answer, form: FormData) => Promise<Answer>;
}

const INITIAL: Answer = { status: "idle", email: "" };

/**
 * The form that deletes the account: the account's address, typed to confirm, and the button. Once
 * deleted, the browser goes to the site with a full page load. `noValidate` leaves the checks to
 * the server, whose messages are in Basque.
 */
export function DeleteAccountForm({ action }: DeleteAccountFormProps) {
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
				label={m.dashboard_settings_delete_confirm_label()}
				placeholder={m.dashboard_email_placeholder()}
				value={email}
				onChange={setEmail}
				error={
					state.status === "wrong-email"
						? m.dashboard_settings_delete_wrong_email()
						: undefined
				}
			/>
			{state.status === "reauthentication-needed" && (
				<Notice tone="error">{m.dashboard_settings_check_expired()}</Notice>
			)}
			<SubmitButton variant="danger" icon="trash" size="lg" block>
				{m.dashboard_settings_delete_submit()}
			</SubmitButton>
		</form>
	);
}
