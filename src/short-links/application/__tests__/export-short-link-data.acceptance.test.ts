import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { PASSING_REPORT_BOT_TOKEN } from "../../infrastructure/__testing__/fake-report-bot-check";
import { reportShortLinkUseCase } from "../../infrastructure/__testing__/report-use-case";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import { ExportShortLinkData } from "../export-short-link-data";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const LATER = new Date("2026-12-11T09:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";

async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	await useCases.createShortLink.execute({
		accountId: ANE,
		destination: "example.com/azoka",
		code: "azoka",
		title: "Gabonetako azoka",
		source: "newsletter",
		campaign: "gabonak",
	});
	dependencies.clock.advance(1);
	await useCases.createShortLink.execute({
		accountId: ANE,
		destination: "https://example.org/",
		code: "bigarrena",
	});
	await useCases.createShortLink.execute({
		accountId: JON,
		destination: "https://example.net/",
		code: "jonena",
	});
	return {
		...dependencies,
		...useCases,
		exportData: new ExportShortLinkData(dependencies.links),
	};
}

describe("exportShortLinkData", () => {
	it("holds each of the account's links, newest first, with its campaign, status and dates", async () => {
		const { exportData, pauseShortLink, clock } = await setup();
		clock.advance(LATER.getTime() - clock.now().getTime());
		await pauseShortLink.execute({ accountId: ANE, code: "azoka" });

		expect(await exportData.execute(ANE)).toStrictEqual({
			shortLinks: [
				{
					code: "bigarrena",
					destination: "https://example.org/",
					title: null,
					campaign: { source: null, medium: null, campaign: null },
					status: "active",
					createdAt: new Date(NOW.getTime() + 1),
					updatedAt: new Date(NOW.getTime() + 1),
				},
				{
					code: "azoka",
					destination: "https://example.com/azoka",
					title: "Gabonetako azoka",
					campaign: { source: "newsletter", medium: null, campaign: "gabonak" },
					status: "paused",
					createdAt: NOW,
					updatedAt: LATER,
				},
			],
		});
	});

	it("holds no other account's links", async () => {
		const { exportData } = await setup();

		expect(JSON.stringify(await exportData.execute(JON))).not.toContain("azoka");
	});

	it("holds an empty list for an account with no links", async () => {
		const { exportData } = await setup();

		expect(await exportData.execute("0193a1b2-0000-7000-8000-0000000000cc")).toStrictEqual({
			shortLinks: [],
		});
	});

	it("leaves out the reports about its links, which are about the link and not given by its owner", async () => {
		const dependencies = await setup();
		const before = await dependencies.exportData.execute(ANE);

		await reportShortLinkUseCase(dependencies).execute({
			address: "kode.eus/k/azoka",
			reason: "fraud",
			description: "Iruzurra da",
			botToken: PASSING_REPORT_BOT_TOKEN,
		});

		expect(dependencies.reports.all).toHaveLength(1);
		expect(await dependencies.exportData.execute(ANE)).toStrictEqual(before);
	});

	it("shows a blocked link's status as blocked", async () => {
		const { exportData, links } = await setup();
		for (const azoka of links.all.filter(({ code }) => code === "azoka")) {
			// oxlint-disable-next-line no-await-in-loop -- the one link
			await links.save(azoka.block(LATER));
		}

		const { shortLinks } = await exportData.execute(ANE);

		expect(shortLinks.find(({ code }) => code === "azoka")).toMatchObject({
			status: "blocked",
			updatedAt: LATER,
		});
	});
});
