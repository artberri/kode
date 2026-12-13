"use client";

import { useActionState, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Notice } from "@/shared/ui/notice";
import { SubmitButton } from "@/shared/ui/submit-button";
import { TextField } from "@/shared/ui/text-field";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import type { EmailChangeAnswer as Answer } from "../web/settings-handlers";

export interface EmailChangeFormProps {
	/** The Server Action it posts to. */
	readonly action: (previous: Answer, form: FormData) => Promise<Answer>;
}

const INITIAL: Answer = { status: "idle", email: "" };

/** Why the field is wrong, for the answers about the address itself. */
function fieldError(status: Answer["status"]): string | undefined {
	if (status === "invalid-email") {
		return m.dashboard_email_invalid();
	}
	return status === "same-email" ? m.dashboard_settings_email_same() : undefined;
}

/** The message for each answer about anything but the address. */
const NOTICES: Partial<Record<Answer["status"], () => string>> = {
	"reauthentication-needed": m.dashboard_settings_check_expired,
	"send-failed": m.dashboard_email_send_failed,
	"rate-limited": m.dashboard_rate_limited,
};

function noticeOf(status: Answer["status"]): string | undefined {
	return NOTICES[status]?.();
}

/**
 * The new-address form: the address, and the button that emails a code to it. A new address that
 * has an account answers like any other. `noValidate` leaves the checks to the server, whose
 * messages are in Basque.
 */
export function EmailChangeForm({ action }: EmailChangeFormProps) {
	const [state, formAction] = useActionState(action, INITIAL);
	const [email, setEmail] = useState("email" in state ? state.email : "");
	useFullPageRedirect(state);
	const notice = noticeOf(state.status);
	return (
		<form action={formAction} noValidate className="flex flex-col gap-space-6">
			<TextField
				id="email"
				name="email"
				type="email"
				inputMode="email"
				autoComplete="email"
				label={m.dashboard_settings_email_new_label()}
				placeholder={m.dashboard_email_placeholder()}
				value={email}
				onChange={setEmail}
				error={fieldError(state.status)}
			/>
			{notice !== undefined && <Notice tone="error">{notice}</Notice>}
			<SubmitButton size="lg" block>
				{m.dashboard_settings_email_submit()}
			</SubmitButton>
		</form>
	);
}
