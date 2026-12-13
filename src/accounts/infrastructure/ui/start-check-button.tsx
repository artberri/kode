"use client";

import { useActionState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import type { ButtonVariant } from "@/shared/ui/button";
import type { IconName } from "@/shared/ui/icon";
import { Notice } from "@/shared/ui/notice";
import { SubmitButton } from "@/shared/ui/submit-button";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import type { StartCheckAnswer as Answer } from "../web/settings-handlers";

export interface StartCheckButtonProps {
	/** The Server Action it posts to, which starts the re-authentication check. */
	readonly action: (previous: Answer, form: FormData) => Promise<Answer>;
	/** The button's words. */
	readonly children: string;
	/** Default `outline`; `danger` for an action that can't be undone. */
	readonly variant?: ButtonVariant;
	readonly icon?: IconName;
}

const INITIAL: Answer = { status: "idle" };

/**
 * A settings row's button for a sensitive action: a form, since pressing it can email a code. It
 * goes where the check says, and says why when no code could be sent.
 */
export function StartCheckButton({
	action,
	children,
	variant = "outline",
	icon,
}: StartCheckButtonProps) {
	const [state, formAction] = useActionState(action, INITIAL);
	useFullPageRedirect(state);
	return (
		<form action={formAction} className="flex flex-col items-start gap-space-2 sm:items-end">
			<SubmitButton variant={variant} {...(icon === undefined ? {} : { icon })}>
				{children}
			</SubmitButton>
			{state.status === "send-failed" && (
				<Notice tone="error">{m.dashboard_email_send_failed()}</Notice>
			)}
			{state.status === "rate-limited" && (
				<Notice tone="error">{m.dashboard_rate_limited()}</Notice>
			)}
		</form>
	);
}
