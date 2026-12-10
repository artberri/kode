import { describe, expect, it } from "vitest";

import { emailAddress } from "../../infrastructure/__testing__/helpers";
import { InMemoryAccountRepository } from "../../infrastructure/__testing__/in-memory-account-repository";
import { ListExistingAccounts } from "../list-existing-accounts";

const GONE = "0193a1b2-0000-7000-8000-0000000000ff";

async function setup() {
	const accounts = new InMemoryAccountRepository();
	const ane = await accounts.seed(emailAddress("ane@kode.eus"));
	const jon = await accounts.seed(emailAddress("jon@kode.eus"));
	return { accounts, ane, jon, listExisting: new ListExistingAccounts(accounts) };
}

describe("listExistingAccounts", () => {
	it("answers the ids it is given that name an account, and drops the rest", async () => {
		const { ane, jon, listExisting } = await setup();

		const result = await listExisting.execute([ane.id, GONE, jon.id]);

		expect(result.status).toBe("listed");
		expect(result.accountIds.toSorted()).toStrictEqual([ane.id, jon.id].toSorted());
	});

	it("answers none for a deleted account, or for no ids", async () => {
		const { accounts, ane, listExisting } = await setup();
		await accounts.delete(ane.id);

		expect(await listExisting.execute([ane.id])).toStrictEqual({
			status: "listed",
			accountIds: [],
		});
		expect(await listExisting.execute([])).toStrictEqual({ status: "listed", accountIds: [] });
	});
});
