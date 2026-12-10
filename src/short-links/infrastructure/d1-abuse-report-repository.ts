import type { SaveResult } from "@/shared/building-blocks";

import type { AbuseReportRepository } from "../application/abuse-report-repository";
import { AbuseReport } from "../domain/abuse-report";
import { parseReportReason } from "../domain/report-reason";
import { findAbuseReportsByShortLink, saveAbuseReport } from "./queries";

/** An `abuse_reports` row as the queries read it. */
type AbuseReportRow = findAbuseReportsByShortLink.Row;

/**
 * Abuse reports in D1's `abuse_reports` table, through the slice's Reylo queries
 * (docs/decisions/0028-reylo-d1.md). The table's foreign key to `short_links` deletes a report with
 * its link, and refuses a report of a link that isn't there, which saving answers as `conflict`.
 */
export class D1AbuseReportRepository implements AbuseReportRepository {
	readonly #db: D1Database;

	constructor(database: D1Database) {
		this.#db = database;
	}

	async save(report: AbuseReport): Promise<SaveResult> {
		const saved = await saveAbuseReport.try(this.#db, {
			id: report.id,
			short_link_id: report.shortLinkId,
			reason: report.reason,
			description: report.description ?? null,
			created_at: report.createdAt.getTime(),
			updated_at: report.createdAt.getTime(),
		});
		if (
			saved.error?.code === "SQLITE_CONSTRAINT_FOREIGNKEY" ||
			saved.error?.code === "SQLITE_CONSTRAINT_UNIQUE"
		) {
			return { status: "conflict" };
		}
		if (saved.error !== undefined) {
			throw new Error(`Saving an abuse report failed: ${saved.error.code}`, {
				cause: saved.error,
			});
		}
		return { status: "saved" };
	}

	async findByShortLinkId(shortLinkId: string): Promise<readonly AbuseReport[]> {
		const rows = await findAbuseReportsByShortLink.run(this.#db, {
			short_link_id: shortLinkId,
		});
		return rows.map((row) => toAbuseReport(row));
	}
}

function toAbuseReport(row: AbuseReportRow): AbuseReport {
	const reason = parseReportReason(row.reason);
	if (reason === undefined) {
		throw new Error(`A stored abuse report has an unknown reason: ${row.reason}`);
	}
	return AbuseReport.restore({
		id: row.id,
		shortLinkId: row.short_link_id,
		reason,
		description: row.description ?? undefined,
		createdAt: new Date(row.created_at),
	});
}
