import type { SaveResult } from "@/shared/building-blocks";

import type { AbuseReportRepository } from "../../application/abuse-report-repository";
import type { AbuseReport } from "../../domain/abuse-report";
import type { InMemoryShortLinkRepository } from "./in-memory-short-link-repository";

/**
 * Abuse reports kept in memory, for tests. A report goes with its link, as the database's
 * cascade deletes it, and one about a link that isn't there is refused with `conflict`, as its
 * foreign key refuses it.
 */
export class InMemoryAbuseReportRepository implements AbuseReportRepository {
	readonly #links: InMemoryShortLinkRepository;
	#reports: AbuseReport[] = [];

	constructor(links: InMemoryShortLinkRepository) {
		this.#links = links;
	}

	/** Every report stored whose link still exists, oldest first. */
	get all(): readonly AbuseReport[] {
		return this.#alive();
	}

	async save(report: AbuseReport): Promise<SaveResult> {
		if (!this.#links.all.some((link) => link.id === report.shortLinkId)) {
			return await Promise.resolve({ status: "conflict" });
		}
		this.#reports = [...this.#reports.filter((stored) => stored.id !== report.id), report];
		return await Promise.resolve({ status: "saved" });
	}

	async findByShortLinkId(shortLinkId: string): Promise<readonly AbuseReport[]> {
		return await Promise.resolve(
			this.#alive()
				.filter((report) => report.shortLinkId === shortLinkId)
				.toSorted((a, b) => a.id.localeCompare(b.id)),
		);
	}

	#alive(): readonly AbuseReport[] {
		const ids = new Set(this.#links.all.map((link) => link.id));
		return this.#reports.filter((report) => ids.has(report.shortLinkId));
	}
}
