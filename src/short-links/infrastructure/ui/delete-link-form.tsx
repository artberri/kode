"use client";

import { useActionState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/notice";
import { SubmitButton } from "@/shared/ui/submit-button";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import { type FormAction, LINK_CODE_FIELD } from "../web/link-list-handlers";
import type { DeleteAnswer } from "../web/link-page-handlers";
import { linkPagePath } from "../web/paths";

interface DeleteLinkFormProps {
	readonly code: string;
	/** The Server Action that deletes the link. */
	readonly action: FormAction<DeleteAnswer>;
}

/** "Ezabatu betiko", which deletes the link and goes back to the list, and "Utzi", back to its page. */
export function DeleteLinkForm({ code, action }: DeleteLinkFormProps) {
	const [state, formAction] = useActionState(action, { status: "idle" });
	const leaving = useFullPageRedirect(state);
	return (
		<form action={formAction} className="m-0 flex flex-col gap-space-5">
			{state.status === "refused" && (
				<Notice tone="error">{m.dashboard_link_delete_refused()}</Notice>
			)}
			<input type="hidden" name={LINK_CODE_FIELD} value={code} />
			<div className="flex flex-wrap items-center gap-3">
				<SubmitButton variant="danger" icon="trash" leaving={leaving}>
					{m.dashboard_link_delete_submit()}
				</SubmitButton>
				<Button variant="outline" href={linkPagePath(code)}>
					{m.dashboard_links_form_cancel()}
				</Button>
			</div>
		</form>
	);
}
