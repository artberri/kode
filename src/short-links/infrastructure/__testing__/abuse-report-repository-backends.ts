import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { AbuseReportRepository } from "../../application/abuse-report-repository";
import type { ShortLinkRepository } from "../../application/short-link-repository";
import { D1AbuseReportRepository } from "../d1-abuse-report-repository";
import { D1ShortLinkRepository } from "../d1-short-link-repository";
import { InMemoryAbuseReportRepository } from "./in-memory-abuse-report-repository";
import { InMemoryShortLinkRepository } from "./in-memory-short-link-repository";

// What the abuse report repository's contract test runs against: the fake and the D1 repository,
// each with the link repository whose deletes its reports follow.

/** A store opened for one suite. */
export interface OpenAbuseReportBackend {
	/** Both repositories over an empty store. */
	empty(): Promise<{
		readonly links: ShortLinkRepository;
		readonly reports: AbuseReportRepository;
	}>;
	dispose(): Promise<void>;
}

export interface AbuseReportBackend {
	readonly name: string;
	open(): Promise<OpenAbuseReportBackend>;
}

const inMemory: AbuseReportBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			empty: async () => {
				const links = new InMemoryShortLinkRepository();
				return await Promise.resolve({
					links,
					reports: new InMemoryAbuseReportRepository(links),
				});
			},
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

const d1: AbuseReportBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		return {
			empty: async () => {
				// Deleting the codes deletes the links, which reference them, and the reports, which reference the links.
				await local.binding.prepare("DELETE FROM short_link_codes").run();
				return {
					links: new D1ShortLinkRepository(local.binding),
					reports: new D1AbuseReportRepository(local.binding),
				};
			},
			dispose: local.dispose,
		};
	},
};

/** Every store the contract test runs against. */
export const ABUSE_REPORT_BACKENDS: readonly AbuseReportBackend[] = [inMemory, d1];
