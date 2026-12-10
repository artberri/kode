/** Why someone reports a short link: it leads to a scam, to harmful software, to spam, or to something else. */
export const REPORT_REASONS = ["fraud", "malware", "spam", "other"] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

/** The reason a form posted, or `undefined` when it is none of them. */
export function parseReportReason(input: string): ReportReason | undefined {
	return REPORT_REASONS.find((reason) => reason === input);
}
