import { m } from "@/shared/i18n/paraglide/messages";
import { Notice } from "@/shared/ui/notice";

import { REPORT_PAGE } from "../web/paths";
import type { ReportFormState } from "../web/report-handler";

/** What is wrong that no field is to blame for. */
export function Problem({ status }: { readonly status: ReportFormState["status"] }) {
	if (status === "invalid-reason") {
		return <Notice tone="error">{m.report_reason_invalid()}</Notice>;
	}
	if (status === "bot-check-failed") {
		return <Notice tone="error">{m.report_bot_check_failed()}</Notice>;
	}
	if (status === "rate-limited") {
		return <Notice tone="error">{m.report_rate_limited()}</Notice>;
	}
	if (status === "refused") {
		return <Notice tone="error">{m.report_refused()}</Notice>;
	}
	return null;
}

/** The thanks that replaces the form once a report is in, the same whatever the code. */
export function Thanks() {
	return (
		<div className="flex flex-col gap-space-4">
			<Notice tone="success">
				<strong>{m.report_thanks_title()}</strong> {m.report_thanks_text()}
			</Notice>
			<a href={REPORT_PAGE} className="font-bold text-ink hover:text-violet">
				{m.report_thanks_another()}
			</a>
		</div>
	);
}
