import { Repository } from "@/shared/building-blocks";

import type { AbuseReport } from "../domain/abuse-report";

/**
 * Where abuse reports are kept. A report goes with the link it is about. Saving answers
 * `conflict` when the link no longer exists, since a report of a link deleted meanwhile has
 * nothing to belong to.
 */
export abstract class AbuseReportRepository extends Repository<AbuseReport> {
	/** The reports about the link, oldest first. */
	abstract findByShortLinkId(shortLinkId: string): Promise<readonly AbuseReport[]>;
}
