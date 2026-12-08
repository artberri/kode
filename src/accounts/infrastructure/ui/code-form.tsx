"use client";

import { useActionState, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/notice";

import { NEXT_FIELD } from "../web/settings-handlers";
import type { CodeFormState, Redirect } from "../web/sign-in-handlers";
import { CodeField } from "./code-field";
import { useFullPageRedirect } from "./use-full-page-redirect";

/** What the form's action answers: the form's state, or where to go once the code passed. */
type CodeFormAnswer<Done extends string> = CodeFormState | Redirect<Done>;

export interface CodeFormProps<Done extends string> {
	/** The Server Action it posts to. */
	readonly action: (
		previous: CodeFormAnswer<Done>,
		form: FormData,
	) => Promise<CodeFormAnswer<Done>>;
	/** The button's words: what typing the right code does. */
	readonly submitLabel: string;
	/** Where to go to ask for a new code. */
	readonly askAgainHref: string;
	/** The step the re-authentication check leads to, posted with the code; none for sign-in. */
	readonly nextStep?: string;
	/** Whether the field says how to type the code under it: the sign-in page does. */
	readonly withHint?: boolean;
}

const INITIAL: CodeFormState = { status: "idle", code: "" };

/**
 * A code page's card, for signing in or for a sensitive action: the code field and its button, then a way to ask for a new code, which
 * turns into a button once a code has failed. A wrong, expired or used code all fail the same way.
 */
export function CodeForm<Done extends string>({
	action,
	submitLabel,
	askAgainHref,
	nextStep,
	withHint = false,
}: CodeFormProps<Done>) {
	const [state, formAction] = useActionState<CodeFormAnswer<Done>, FormData>(action, INITIAL);
	const [code, setCode] = useState("code" in state ? state.code : "");
	useFullPageRedirect(state);
	const failed = state.status === "failed";
	return (
		<>
			<form action={formAction} noValidate className="flex flex-col gap-space-6">
				{nextStep !== undefined && (
					<input type="hidden" name={NEXT_FIELD} value={nextStep} />
				)}
				<CodeField
					label={m.dashboard_code_label()}
					placeholder={m.dashboard_code_placeholder()}
					hint={withHint ? m.dashboard_code_hint() : undefined}
					value={code}
					onChange={setCode}
					error={failed ? m.dashboard_code_failed() : undefined}
				/>
				{state.status === "rate-limited" && (
					<Notice tone="error">{m.dashboard_rate_limited()}</Notice>
				)}
				<Button type="submit" size="lg" block>
					{submitLabel}
				</Button>
			</form>
			{failed ? (
				<Button href={askAgainHref} variant="outline" size="lg" block>
					{m.dashboard_code_ask_again()}
				</Button>
			) : (
				<p className="m-0 border-t-soft border-line pt-space-5 text-[15px] text-ink-muted">
					{m.dashboard_code_not_arrived()}{" "}
					<a href={askAgainHref} className="font-bold text-ink hover:text-violet">
						{m.dashboard_code_ask_again()}
					</a>
				</p>
			)}
		</>
	);
}
