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

const CREATED_AT = new Date("2026-12-07T10:00:00.123Z");
const NEW = { id: "0193a1b2-0000-7000-8000-000000000001", email: address("ane@kode.eus") };
const PROPS = { ...NEW, createdAt: CREATED_AT };

describe("Account", () => {
	it("creates an account for an address, under the id it is given, created now", () => {
		expect(Account.create({ ...NEW, now: CREATED_AT })).toMatchObject(PROPS);
	});

	it("restores an account as it was stored, equal to the one created", () => {
		expect(Account.restore(PROPS)).toStrictEqual(Account.create({ ...NEW, now: CREATED_AT }));
	});

	it("keeps its own copy of the creation date", () => {
		const createdAt = new Date(CREATED_AT);
		const account = Account.restore({ ...NEW, createdAt });

		createdAt.setTime(0);

		expect(account.createdAt).toEqual(CREATED_AT);
	});

	it("tells two accounts apart by what they hold", () => {
		expect(Account.restore(PROPS)).not.toStrictEqual(
			Account.restore({ ...PROPS, id: "0193a1b2-0000-7000-8000-000000000002" }),
		);
	});

	it("changes its address, keeping its id and when it was created", () => {
		const account = Account.restore(PROPS);

		const changed = account.changeEmail(address("jon@kode.eus"));

		expect(changed).toStrictEqual(
			Account.restore({ ...PROPS, email: address("jon@kode.eus") }),
		);
		expect(account).toStrictEqual(Account.restore(PROPS));
	});

	it("is frozen, so nothing can change it in place", () => {
		expect(Object.isFrozen(Account.restore(PROPS))).toBe(true);
	});
});
