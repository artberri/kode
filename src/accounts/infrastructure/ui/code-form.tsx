"use client";

import { useActionState, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";

import { SIGN_IN_PAGE } from "../web/paths";
import type { CodeFormState } from "../web/sign-in-handlers";
import { CodeField } from "./code-field";

export interface CodeFormProps {
	/** The Server Action it posts to. */
	readonly action: (previous: CodeFormState, form: FormData) => Promise<CodeFormState>;
}

const INITIAL: CodeFormState = { status: "idle", code: "" };

/**
 * The code page's card: the code field and its button, then a way to ask for a new code, which
 * turns into a button once a code has failed. A wrong, expired or used code all fail the same way.
 */
export function CodeForm({ action }: CodeFormProps) {
	const [state, formAction] = useActionState(action, INITIAL);
	const [code, setCode] = useState(state.code);
	const failed = state.status === "failed";
	return (
		<>
			<form action={formAction} noValidate className="flex flex-col gap-space-6">
				<CodeField
					label={m.dashboard_code_label()}
					placeholder={m.dashboard_code_placeholder()}
					hint={m.dashboard_code_hint()}
					value={code}
					onChange={setCode}
					error={failed ? m.dashboard_code_failed() : undefined}
				/>
				<Button type="submit" size="lg" block>
					{m.dashboard_code_submit()}
				</Button>
			</form>
			{failed ? (
				<Button href={SIGN_IN_PAGE} variant="outline" size="lg" block>
					{m.dashboard_code_ask_again()}
				</Button>
			) : (
				<p className="m-0 border-t-soft border-line pt-space-5 text-[15px] text-ink-muted">
					{m.dashboard_code_not_arrived()}{" "}
					<a href={SIGN_IN_PAGE} className="font-bold text-ink hover:text-violet">
						{m.dashboard_code_ask_again()}
					</a>
				</p>
			)}
		</>
	);
}
