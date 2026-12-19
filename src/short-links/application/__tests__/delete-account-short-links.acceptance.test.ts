import { describe, expect, it } from "vitest";

import { DAILY_LINK_LIMIT } from "../../domain/limits";
import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import { LINKS_DELETED_PER_RUN } from "../delete-account-short-links";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";

/** The account with `count` links, coded `link-1` onwards, and another account with one link. */
async function setup(count = 3) {
	const dependencies = shortLinkDependencies(NOW);
	const { createShortLink, deleteAccountShortLinks } = shortLinkUseCases(dependencies);
	for (let index = 1; index <= count; index += 1) {
		// oxlint-disable-next-line no-await-in-loop -- created one after the other, as a person would
		await createShortLink.execute({
			accountId: ACCOUNT_ID,
			destination: "https://example.com/",
			code: `link-${index}`,
		});
		if (index % DAILY_LINK_LIMIT === 0) {
			// A big account is kept under the daily limit, which has its own tests.
			// oxlint-disable-next-line no-await-in-loop -- between two creations
			await dependencies.creations.deleteByAccount(ACCOUNT_ID);
		}
	}
	await createShortLink.execute({
		accountId: OTHER_ACCOUNT_ID,
		destination: "https://example.org/",
		code: "bestearena",
	});
	dependencies.logger.entries.length = 0;
	const run = async (accountId = ACCOUNT_ID) =>
		await deleteAccountShortLinks.execute({ accountId, limit: LINKS_DELETED_PER_RUN });
	const linksOf = (accountId: string) =>
		dependencies.links.all.filter((link) => link.accountId === accountId);
	return { ...dependencies, createShortLink, run, linksOf };
}

describe("deleteAccountShortLinks", () => {
	it("deletes every link of the account and its redirect entry, and no other account's", async () => {
		const { run, linksOf, directory } = await setup();

		expect(await run()).toStrictEqual({ status: "deleted", count: 3 });

		expect(linksOf(ACCOUNT_ID)).toStrictEqual([]);
		expect([...directory.entries.keys()]).toStrictEqual(["bestearena"]);
		expect(linksOf(OTHER_ACCOUNT_ID)).toHaveLength(1);
	});

	it("deletes the account's creation records, and no other account's", async () => {
		const { run, creations } = await setup();
		expect(creations.all.map(({ accountId }) => accountId)).toStrictEqual([
			ACCOUNT_ID,
			ACCOUNT_ID,
			ACCOUNT_ID,
			OTHER_ACCOUNT_ID,
		]);

		await run();

		expect(creations.all.map(({ accountId }) => accountId)).toStrictEqual([OTHER_ACCOUNT_ID]);
	});

	it("keeps the deleted links' codes taken for good", async () => {
		const { run, createShortLink } = await setup();
		await run();

		expect(
			await createShortLink.execute({
				accountId: OTHER_ACCOUNT_ID,
				destination: "https://example.org/",
				code: "link-1",
			}),
		).toStrictEqual({ status: "invalid", field: "code", reason: "code-taken" });
	});

	it("does nothing the second time, and succeeds", async () => {
		const { run, links } = await setup();
		await run();
		const after = links.all;

		expect(await run()).toStrictEqual({ status: "deleted", count: 0 });
		expect(links.all).toStrictEqual(after);
	});

	it("fails when a redirect entry can't be removed, deleting no link, and finishes on the next run", async () => {
		const { run, linksOf, directory } = await setup();
		directory.failNextWrite();

		await expect(run()).rejects.toThrow(Error);
		expect(linksOf(ACCOUNT_ID)).toHaveLength(3);
		expect(directory.entries.size).toBe(4);

		expect(await run()).toStrictEqual({ status: "deleted", count: 3 });
		expect(linksOf(ACCOUNT_ID)).toStrictEqual([]);
		expect(directory.entries.size).toBe(1);
	});

	it("deletes at most 500 links a run, and says some are left", async () => {
		const { run, linksOf, directory } = await setup(LINKS_DELETED_PER_RUN + 1);

		expect(await run()).toStrictEqual({ status: "more-left", count: 500 });
		expect(linksOf(ACCOUNT_ID)).toHaveLength(1);
		expect(directory.entries.size).toBe(2);

		expect(await run()).toStrictEqual({ status: "deleted", count: 1 });
		expect(linksOf(ACCOUNT_ID)).toStrictEqual([]);
	});

	it("logs its outcome and count, and no code or destination", async () => {
		const { run, logger } = await setup();

		await run();

		expect(logger.entries).toStrictEqual([
			{
				event: "short_links.delete_account_short_links",
				outcome: "deleted",
				count: 3,
				durationMs: 0,
			},
		]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain("link-");
		expect(logged).not.toContain("example");
	});
});
