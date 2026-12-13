"use client";

import { useActionState } from "react";

import type { IconName } from "@/shared/ui/icon";
import { OverflowMenuButton } from "@/shared/ui/overflow-menu";
import { useFullPageRedirect } from "@/shared/ui/use-full-page-redirect";

import {
	type FormAction,
	LINK_CODE_FIELD,
	type StatusChangeAnswer,
} from "../web/link-list-handlers";

interface LinkStatusFormProps<Status extends string> {
	/** The Server Action that pauses or resumes the link. */
	readonly action: FormAction<StatusChangeAnswer<Status>>;
	readonly code: string;
	readonly icon: IconName;
	/** The verb: "Eten", "Aktibatu". */
	readonly children: string;
}

/**
 * A menu item that pauses or resumes a link at once: a form naming its code, which goes back to the
 * list with a full page load (docs/FOOTGUNS.md), or with the action's own redirect without JavaScript.
 */
export function LinkStatusForm<Status extends string>({
	action,
	code,
	icon,
	children,
}: LinkStatusFormProps<Status>) {
	const [state, formAction] = useActionState<StatusChangeAnswer<Status>, FormData>(action, {
		status: "idle",
	});
	useFullPageRedirect(state);
	return (
		<form action={formAction} className="m-0">
			<input type="hidden" name={LINK_CODE_FIELD} value={code} />
			<OverflowMenuButton icon={icon}>{children}</OverflowMenuButton>
		</form>
	);
}
