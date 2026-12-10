import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { AbuseReportRepository } from "../../application/abuse-report-repository";
import type { ShortLinkRepository } from "../../application/short-link-repository";
import { AbuseReport, type AbuseReportProps } from "../../domain/abuse-report";
import {
	ABUSE_REPORT_BACKENDS,
	type OpenAbuseReportBackend,
} from "../__testing__/abuse-report-repository-backends";
import { newShortLink } from "../__testing__/fixtures";

const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const NOW = new Date("2026-12-10T10:00:00.123Z");

function report(shortLinkId: string, id: string, overrides: Partial<AbuseReportProps> = {}) {
	return AbuseReport.create({
		id,
		shortLinkId,
		reason: "fraud",
		description: "Pasahitzak eskatzen ditu",
		createdAt: NOW,
		...overrides,
	});
}

describe.each(ABUSE_REPORT_BACKENDS)("AbuseReportRepository, $name", (backend) => {
	let store: OpenAbuseReportBackend;
	let links: ShortLinkRepository;
	let reports: AbuseReportRepository;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		({ links, reports } = await store.empty());
	});

	it("reads a saved report back whole, oldest first", async () => {
		const link = newShortLink({ accountId: ANE, code: "gure-denda", now: NOW });
		await links.save(link);
		const first = report(link.id, "0193a1b2-0000-7000-8000-000000000001");
		const second = report(link.id, "0193a1b2-0000-7000-8000-000000000002", {
			reason: "other",
			description: undefined,
		});

		expect(await reports.save(second)).toStrictEqual({ status: "saved" });
		expect(await reports.save(first)).toStrictEqual({ status: "saved" });

		expect(await reports.findByShortLinkId(link.id)).toStrictEqual([first, second]);
	});

	it("keeps each link's reports apart", async () => {
		const mine = newShortLink({ accountId: ANE, code: "gure-denda", now: NOW });
		const other = newShortLink({ accountId: ANE, code: "beste-bat", now: NOW });
		await links.save(mine);
		await links.save(other);
		await reports.save(report(other.id, "0193a1b2-0000-7000-8000-000000000001"));

		expect(await reports.findByShortLinkId(mine.id)).toStrictEqual([]);
	});

	it("refuses a report of a link that isn't there", async () => {
		expect(
			await reports.save(
				report(
					"0193a1b2-0000-7000-8000-0000000000ff",
					"0193a1b2-0000-7000-8000-000000000001",
				),
			),
		).toStrictEqual({ status: "conflict" });
	});

	it("loses a link's reports when the link is deleted", async () => {
		const link = newShortLink({ accountId: ANE, code: "gure-denda", now: NOW });
		const kept = newShortLink({ accountId: ANE, code: "beste-bat", now: NOW });
		await links.save(link);
		await links.save(kept);
		await reports.save(report(link.id, "0193a1b2-0000-7000-8000-000000000001"));
		const keptReport = report(kept.id, "0193a1b2-0000-7000-8000-000000000002");
		await reports.save(keptReport);

		await links.delete(link.id);

		expect(await reports.findByShortLinkId(link.id)).toStrictEqual([]);
		expect(await reports.findByShortLinkId(kept.id)).toStrictEqual([keptReport]);
	});

	it("loses a link's reports when the links are deleted in one go", async () => {
		const link = newShortLink({ accountId: ANE, code: "gure-denda", now: NOW });
		await links.save(link);
		await reports.save(report(link.id, "0193a1b2-0000-7000-8000-000000000001"));

		await links.deleteMany([link.id]);

		expect(await reports.findByShortLinkId(link.id)).toStrictEqual([]);
	});
});
