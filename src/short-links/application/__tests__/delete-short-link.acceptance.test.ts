import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";

async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const { createShortLink, deleteShortLink } = shortLinkUseCases(dependencies);
	await createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/",
		code: "gure-denda",
	});
	dependencies.logger.entries.length = 0;
	const remove = async (accountId = ACCOUNT_ID, code = "gure-denda") =>
		await deleteShortLink.execute({ accountId, code });
	return { ...dependencies, createShortLink, remove };
}

describe("deleteShortLink", () => {
	it("deletes the owner's link and its redirect entry", async () => {
		const { remove, links, directory } = await setup();

		expect(await remove()).toStrictEqual({ status: "deleted" });

		expect(links.all).toStrictEqual([]);
		expect(directory.entries.size).toBe(0);
	});

	it("publishes short-link.deleted after deleting the link", async () => {
		const { remove, events, links } = await setup();
		const shortLinkId = links.all[0]?.id;
		events.whenPublished(async () => {
			expect(links.all).toStrictEqual([]);
			await Promise.resolve();
		});

		await remove();

		expect(events.published).toStrictEqual([
			{
				type: "short-link.deleted",
				accountId: ACCOUNT_ID,
				shortLinkId,
				code: "gure-denda",
				occurredAt: NOW,
			},
		]);
	});

	it("keeps its code taken for good", async () => {
		const { remove, createShortLink } = await setup();
		await remove();

		expect(
			await createShortLink.execute({
				accountId: ACCOUNT_ID,
				destination: "example.org",
				code: "gure-denda",
			}),
		).toStrictEqual({ status: "invalid", field: "code", reason: "code-taken" });
	});

	it.each([
		["another account's link", OTHER_ACCOUNT_ID, "gure-denda"],
		["a code no link has", ACCOUNT_ID, "beste-bat"],
		["a code that can't be one", ACCOUNT_ID, "a b"],
	])("answers not-found for %s, and deletes nothing", async (_, accountId, code) => {
		const { remove, links, directory, events } = await setup();
		const before = { links: links.all, entries: new Map(directory.entries) };

		expect(await remove(accountId, code)).toStrictEqual({ status: "not-found" });
		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
		expect(events.published).toStrictEqual([]);
	});

	it("answers not-found for a link deleted already", async () => {
		const { remove } = await setup();
		await remove();

		expect(await remove()).toStrictEqual({ status: "not-found" });
	});

	it("fails and deletes nothing when the redirect entry can't be removed", async () => {
		const { remove, links, directory } = await setup();
		const before = { links: links.all, entries: new Map(directory.entries) };
		directory.failNextWrite();

		await expect(remove()).rejects.toThrow(Error);

		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
	});

	it("logs its outcome, and not the code", async () => {
		const { remove, logger } = await setup();

		await remove(OTHER_ACCOUNT_ID);
		await remove();

		expect(logger.entries).toStrictEqual([
			{ event: "short_links.delete_short_link", outcome: "not-found", durationMs: 0 },
			{ event: "short_links.delete_short_link", outcome: "deleted", durationMs: 0 },
		]);
		expect(JSON.stringify(logger.entries)).not.toContain("gure-denda");
	});
});
