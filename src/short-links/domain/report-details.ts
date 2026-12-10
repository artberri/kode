import { parseReportDescription } from "./abuse-report";
import { parseReportReason, type ReportReason } from "./report-reason";
import { parseReportedCode } from "./reported-address";
import type { ShortLinkCode } from "./short-link-code";

/** What a reporter typed and picked, as the form posts it. */
export interface TypedReport {
	readonly address: string;
	readonly reason: string;
	readonly description?: string | undefined;
}

export type ReportDetailsResult =
	| {
			readonly status: "valid";
			readonly code: ShortLinkCode;
			readonly reason: ReportReason;
			readonly description: string | undefined;
	  }
	| {
			readonly status: "invalid";
			readonly reason: "invalid-address" | "invalid-reason" | "description-too-long";
	  };

/** Checks what a reporter typed, field by field in the order of the form. */
export function parseReportDetails(input: TypedReport): ReportDetailsResult {
	const code = parseReportedCode(input.address);
	if (code === undefined) {
		return { status: "invalid", reason: "invalid-address" };
	}
	const reason = parseReportReason(input.reason);
	if (reason === undefined) {
		return { status: "invalid", reason: "invalid-reason" };
	}
	const description = parseReportDescription(input.description);
	if (description.status === "invalid") {
		return description;
	}
	return { status: "valid", code, reason, description: description.description };
}
