import { describe, expect, it } from "vitest";

import { ListExistingAccounts } from "@/accounts/application/list-existing-accounts";
import { emailAddress } from "@/accounts/infrastructure/__testing__/helpers";
import { InMemoryAccountRepository } from "@/accounts/infrastructure/__testing__/in-memory-account-repository";
import { shortLinkDependencies } from "@/short-links/infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "@/short-links/infrastructure/__testing__/use-cases";

import { deleteOrphanedShortLinks } from "../short-link-reconciliation";

const NOW = new Date("2026-12-10T03:00:00.000Z");
const GONE = "0193a1b2-0000-7000-8000-0000000000f1";
const ALSO_GONE = "0193a1b2-0000-7000-8000-0000000000f2";

/** An account that exists, the links of it and of two accounts that are gone, and the job's use cases. */
async function setup(linksOfEachGone = 2) {
	const accounts = new InMemoryAccountRepository();
	const ane = await accounts.seed(emailAddress("ane@kode.eus"), NOW);
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	const owners: [string, string][] = [[ane.id, "anerena"]];
	for (const [prefix, accountId] of [
		["gone", GONE],
		["also-gone", ALSO_GONE],
	] as const) {
		for (let index = 1; index <= linksOfEachGone; index += 1) {
			owners.push([accountId, `${prefix}-${index}`]);
		}
	}
	for (const [accountId, code] of owners) {
		// oxlint-disable-next-line no-await-in-loop -- created one after the other
		await useCases.createShortLink.execute({ accountId, destination: "example.com", code });
	}
	const run = async (budget?: number) =>
		await deleteOrphanedShortLinks(
			{
				listOwners: useCases.listShortLinkOwners,
				listExisting: new ListExistingAccounts(accounts),
				deleteLinks: useCases.deleteAccountShortLinks,
			},
			budget,
		);
	const ownersLeft = () => [...new Set(dependencies.links.all.map((link) => link.accountId))];
	return { ...dependencies, ane, run, ownersLeft };
}

describe("deleteOrphanedShortLinks", () => {
	it("deletes the links and redirect entries of accounts that are gone, and keeps the rest", async () => {
		const { run, ane, ownersLeft, directory } = await setup();

		expect(await run()).toStrictEqual({ deleted: 4 });

		expect(ownersLeft()).toStrictEqual([ane.id]);
		expect([...directory.entries.keys()]).toStrictEqual(["anerena"]);
	});

	it("does nothing when no owner is gone", async () => {
		const { run, links } = await setup();
		await run();
		const after = links.all;

		expect(await run()).toStrictEqual({ deleted: 0 });
		expect(links.all).toStrictEqual(after);
	});

	it("deletes at most its budget of links in all, across accounts, and the rest on later runs", async () => {
		const { run, links } = await setup(3);

		expect(await run(4)).toStrictEqual({ deleted: 4 });
		expect(links.all).toHaveLength(3);

		expect(await run(4)).toStrictEqual({ deleted: 2 });
		expect(links.all).toHaveLength(1);
	});
});
