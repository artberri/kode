import { useMemo } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { ChoiceChips } from "@/shared/ui/choice-chips";

import { REPORT_REASONS, type ReportReason } from "../../domain/report-reason";
import { REPORT_FIELDS } from "../web/report-handler";

const LABELS: Record<ReportReason, () => string> = {
	fraud: m.report_reason_fraud,
	malware: m.report_reason_malware,
	spam: m.report_reason_spam,
	other: m.report_reason_other,
};

/** The four reasons as pills, none picked to start with, so a report always carries a choice. */
export function ReportReasonChips({
	value,
	onChange,
}: {
	readonly value: ReportReason | "";
	readonly onChange: (reason: ReportReason | "") => void;
}) {
	const items = useMemo(
		() => REPORT_REASONS.map((reason) => ({ value: reason, label: LABELS[reason]() })),
		[],
	);
	return (
		<ChoiceChips
			name={REPORT_FIELDS.reason}
			legend={m.report_reason_legend()}
			items={items}
			value={value}
			onChange={onChange}
		/>
	);
}
