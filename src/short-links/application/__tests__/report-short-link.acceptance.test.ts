import { describe, expect, it } from "vitest";

import { REPORT_DESCRIPTION_MAX_LENGTH } from "../../domain/abuse-report";
import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { PASSING_REPORT_BOT_TOKEN } from "../../infrastructure/__testing__/fake-report-bot-check";
import { reportShortLinkUseCase } from "../../infrastructure/__testing__/report-use-case";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = {
		...shortLinkUseCases(dependencies),
		reportShortLink: reportShortLinkUseCase(dependencies),
	};
	await useCases.createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/",
		code: "gure-denda",
	});
	dependencies.logger.entries.length = 0;
	const report = async (
		input: Partial<Parameters<typeof useCases.reportShortLink.execute>[0]> = {},
	) =>
		await useCases.reportShortLink.execute({
			address: "kode.eus/k/gure-denda",
			reason: "fraud",
			botToken: PASSING_REPORT_BOT_TOKEN,
			ip: "203.0.113.7",
			...input,
		});
	return { ...dependencies, ...useCases, report };
}

describe("reportShortLink", () => {
	it("stores a report of an existing link with its reason, description and when", async () => {
		const { report, reports, links } = await setup();

		expect(await report({ description: "  Pasahitzak eskatzen ditu  " })).toStrictEqual({
			status: "reported",
		});

		const [stored, ...others] = reports.all;
		expect(others).toStrictEqual([]);
		expect(stored).toMatchObject({
			shortLinkId: links.all[0]?.id,
			reason: "fraud",
			description: "Pasahitzak eskatzen ditu",
			createdAt: NOW,
		});
	});

	it("stores a report of a paused link, and one without a description", async () => {
		const { report, reports, pauseShortLink } = await setup();
		await pauseShortLink.execute({ accountId: ACCOUNT_ID, code: "gure-denda" });

		await report({ reason: "spam", description: "   " });

		expect(reports.all).toHaveLength(1);
		expect(reports.all[0]).toMatchObject({ reason: "spam", description: undefined });
	});

	it.each([
		"kode.eus/k/gure-denda",
		"https://kode.eus/k/gure-denda",
		"kode.eus/q/gure-denda",
		"https://www.kode.eus/q/gure-denda/",
		" KODE.eus/k/Gure-Denda ",
		"gure-denda",
	])("finds the link from %j", async (address) => {
		const { report, reports } = await setup();

		await report({ address });

		expect(reports.all).toHaveLength(1);
	});

	it.each([
		"",
		"https://example.com/k/gure-denda",
		"kode.eus/x/gure-denda",
		"kode.eus/k/",
		"a b",
		"salatu",
	])("refuses the address %j and stores nothing", async (address) => {
		const { report, reports, botCheck } = await setup();

		expect(await report({ address })).toStrictEqual({ status: "invalid-address" });

		expect(reports.all).toStrictEqual([]);
		expect(botCheck.checked).toStrictEqual([]);
	});

	it("refuses a reason that is none of the four", async () => {
		const { report, reports } = await setup();

		expect(await report({ reason: "hacking" })).toStrictEqual({ status: "invalid-reason" });
		expect(reports.all).toStrictEqual([]);
	});

	it("takes a description of 1,000 characters and refuses a longer one", async () => {
		const { report, reports } = await setup();

		expect(
			await report({ description: "a".repeat(REPORT_DESCRIPTION_MAX_LENGTH + 1) }),
		).toStrictEqual({ status: "description-too-long" });
		expect(reports.all).toStrictEqual([]);

		await report({ description: "a".repeat(REPORT_DESCRIPTION_MAX_LENGTH) });
		expect(reports.all).toHaveLength(1);
	});

	it("thanks the reporter of a code no link holds, and stores nothing", async () => {
		const { report, reports } = await setup();

		expect(await report({ address: "kode.eus/k/ez-dago" })).toStrictEqual({
			status: "reported",
		});
		expect(reports.all).toStrictEqual([]);
	});

	it("thanks the reporter of a deleted link, and stores nothing", async () => {
		const { report, reports, deleteShortLink } = await setup();
		await deleteShortLink.execute({ accountId: ACCOUNT_ID, code: "gure-denda" });

		expect(await report()).toStrictEqual({ status: "reported" });
		expect(reports.all).toStrictEqual([]);
	});

	it("keeps nothing about the reporter", async () => {
		const { report, reports } = await setup();

		await report({ ip: "203.0.113.7" });

		expect(JSON.stringify(reports.all)).not.toContain("203.0.113.7");
		expect(reports.all.map((stored) => Object.keys(stored).toSorted())).toStrictEqual([
			["createdAt", "description", "id", "reason", "shortLinkId"],
		]);
	});

	it.each([[""], ["wrong-token"]])(
		"stores nothing when the bot check fails with the token %j",
		async (botToken) => {
			const { report, reports } = await setup();

			expect(await report({ botToken })).toStrictEqual({ status: "bot-check-failed" });
			expect(reports.all).toStrictEqual([]);
		},
	);

	it("hands the bot check the IP", async () => {
		const { report, botCheck } = await setup();

		await report({ ip: "203.0.113.7" });

		expect(botCheck.checked).toStrictEqual([
			{ token: PASSING_REPORT_BOT_TOKEN, ip: "203.0.113.7" },
		]);
	});

	it("stores nothing over 5 reports a minute from one IP, and spends no bot check on them", async () => {
		const { report, reports, botCheck } = await setup();
		for (let sent = 0; sent < 5; sent += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after the other, as a person sends them
			await report();
		}

		expect(await report()).toStrictEqual({ status: "rate-limited" });

		expect(reports.all).toHaveLength(5);
		expect(botCheck.checked).toHaveLength(5);
		expect(await report({ ip: "203.0.113.8" })).toStrictEqual({ status: "reported" });
	});

	it("counts an IPv6 address by its /64 prefix", async () => {
		const { report, reportLimiter } = await setup();

		await report({ ip: "2001:db8:1:2::1" });

		expect(reportLimiter.asked).toStrictEqual(["2001:db8:1:2::/64"]);
	});

	it("logs the outcome, and neither the code, the description nor the IP", async () => {
		const { report, logger } = await setup();

		await report({ description: "ezkutuko-testua" });
		await report({ botToken: "wrong-token" });

		const lines = JSON.stringify(logger.entries);
		expect(logger.entries).toStrictEqual([
			expect.objectContaining({
				event: "short_links.report_short_link",
				outcome: "reported",
			}),
			{
				event: "short_links.check_bot",
				outcome: "failed",
				reason: "bot-check",
				code: "invalid-input-response",
			},
			expect.objectContaining({
				event: "short_links.report_short_link",
				outcome: "bot-check-failed",
			}),
		]);
		for (const secret of ["gure-denda", "ezkutuko-testua", "203.0.113.7"]) {
			expect(lines).not.toContain(secret);
		}
	});
});
