import { describe, expect, it } from "vitest";

import { Account } from "./account";
import { type EmailAddress, parseEmailAddress } from "./email-address";

/** An address the test knows is valid. */
function address(input: string): EmailAddress {
	const parsed = parseEmailAddress(input);
	if (parsed === undefined) {
		throw new Error(`${input} is not an email address`);
	}
	return parsed;
}

const EMAIL = address("ane@kode.eus");
const ID = "0193a1b2-0000-7000-8000-000000000001";

describe("Account", () => {
	it("creates an account for an address, under the id it is given", () => {
		const account = Account.create({ id: ID, email: EMAIL });

		expect([account.id, account.email]).toStrictEqual([ID, "ane@kode.eus"]);
	});

	it("restores an account as it was stored", () => {
		const snapshot = { id: ID, email: EMAIL };

		expect(Account.restore(snapshot).toSnapshot()).toStrictEqual(snapshot);
	});
});
