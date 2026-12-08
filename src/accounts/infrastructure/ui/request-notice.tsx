import { m } from "@/shared/i18n/paraglide/messages";
import { Notice } from "@/shared/ui/notice";

import type { RequestFormState } from "../web/sign-in-handlers";

/** Why a post of the sign-up or sign-in form sent nothing, when no field is to blame. */
export function RequestNotice({
	status,
}: {
	readonly status: RequestFormState["status"] | "sent";
}) {
	if (status === "send-failed") {
		return <Notice tone="error">{m.dashboard_email_send_failed()}</Notice>;
	}
	if (status === "bot-check-failed") {
		return <Notice tone="error">{m.dashboard_bot_check_failed()}</Notice>;
	}
	if (status === "rate-limited") {
		return <Notice tone="error">{m.dashboard_rate_limited()}</Notice>;
	}
	return null;
}
