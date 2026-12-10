import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const LATER = new Date(NOW.getTime() + 60_000);
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";

async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	await useCases.createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/",
		code: "gure-denda",
		title: "Denda",
		source: "newsletter",
		campaign: "gabonak",
	});
	dependencies.clock.advance(60_000);
	await useCases.pauseShortLink.execute({ accountId: ACCOUNT_ID, code: "gure-denda" });
	const get = async (accountId = ACCOUNT_ID, code = "gure-denda") =>
		await useCases.getShortLink.execute({ accountId, code });
	return { ...dependencies, get };
}

describe("getShortLink", () => {
	it("answers the owner's link as its owner sees it, found by its code in any case", async () => {
		const { get } = await setup();

		expect(await get(ACCOUNT_ID, "GURE-denda")).toStrictEqual({
			status: "found",
			link: {
				code: "gure-denda",
				destination: "https://example.com/",
				title: "Denda",
				source: "newsletter",
				medium: undefined,
				campaign: "gabonak",
				status: "paused",
				createdAt: NOW,
				updatedAt: LATER,
			},
		});
	});

	it.each([
		["another account's link", OTHER_ACCOUNT_ID, "gure-denda"],
		["a code no link has", ACCOUNT_ID, "beste-bat"],
		["a code that can't be one", ACCOUNT_ID, "a b"],
	])("answers not-found for %s", async (_, accountId, code) => {
		const { get } = await setup();

		expect(await get(accountId, code)).toStrictEqual({ status: "not-found" });
	});
});
