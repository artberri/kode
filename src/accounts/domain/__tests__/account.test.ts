import { describe, expect, it } from "vitest";

import { Account } from "../account";
import { type EmailAddress, parseEmailAddress } from "../email-address";

/** An address the test knows is valid. */
function address(input: string): EmailAddress {
	const parsed = parseEmailAddress(input);
	if (parsed === undefined) {
		throw new Error(`${input} is not an email address`);
	}
	return parsed;
}

const PROPS = { id: "0193a1b2-0000-7000-8000-000000000001", email: address("ane@kode.eus") };

describe("Account", () => {
	it("creates an account for an address, under the id it is given", () => {
		expect(Account.create(PROPS)).toMatchObject(PROPS);
	});

	it("restores an account as it was stored, equal to the one created", () => {
		expect(Account.restore(PROPS)).toStrictEqual(Account.create(PROPS));
	});

	it("tells two accounts apart by what they hold", () => {
		expect(Account.restore(PROPS)).not.toStrictEqual(
			Account.restore({ ...PROPS, id: "0193a1b2-0000-7000-8000-000000000002" }),
		);
	});

	it("is frozen, so nothing can change it in place", () => {
		expect(Object.isFrozen(Account.create(PROPS))).toBe(true);
	});
});
