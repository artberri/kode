import type { ReportReason } from "./report-reason";

/** The longest description a reporter can give, in characters. */
export const REPORT_DESCRIPTION_MAX_LENGTH = 1000;

export type ReportDescriptionResult =
	| { readonly status: "valid"; readonly description: string | undefined }
	| { readonly status: "invalid"; readonly reason: "description-too-long" };

/** Checks a description as typed: trimmed, empty meaning none, at most 1,000 characters. */
export function parseReportDescription(input?: string): ReportDescriptionResult {
	const description = input?.trim() ?? "";
	if (description.length > REPORT_DESCRIPTION_MAX_LENGTH) {
		return { status: "invalid", reason: "description-too-long" };
	}
	return { status: "valid", description: description === "" ? undefined : description };
}

/** What an abuse report is made of: what `restore` takes. */
export interface AbuseReportProps {
	/** A UUIDv7. */
	readonly id: string;
	/** The id of the short link it is about, which it goes with. */
	readonly shortLinkId: string;
	readonly reason: ReportReason;
	readonly description: string | undefined;
	readonly createdAt: Date;
}

/**
 * What someone reported about a short link, kept for review. It records nothing about the
 * reporter. It is immutable: frozen once built (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class AbuseReport implements AbuseReportProps {
	/** Only for its type: a private member makes `AbuseReport` nominal. */
	declare private readonly nominal: never;

	readonly id: string;
	readonly shortLinkId: string;
	readonly reason: ReportReason;
	readonly description: string | undefined;
	/** A copy of the date it was given. */
	readonly createdAt: Date;

	private constructor(props: AbuseReportProps) {
		this.id = props.id;
		this.shortLinkId = props.shortLinkId;
		this.reason = props.reason;
		this.description = props.description;
		this.createdAt = new Date(props.createdAt);
		Object.freeze(this);
	}

	/** A new report, made at `now`. */
	static create(props: AbuseReportProps): AbuseReport {
		return new AbuseReport(props);
	}

	/** A report as it was stored. */
	static restore(props: AbuseReportProps): AbuseReport {
		return new AbuseReport(props);
	}
}
