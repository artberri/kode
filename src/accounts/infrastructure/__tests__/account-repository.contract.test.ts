import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { Account } from "../../domain/account";
import { emailAddress } from "../__testing__/helpers";
import {
	type OpenBackend,
	REPOSITORY_BACKENDS,
	type Repositories,
} from "../__testing__/repository-backends";

const ANE = emailAddress("ane@kode.eus");

describe.each(REPOSITORY_BACKENDS)("AccountRepository, $name", (backend) => {
	let store: OpenBackend;
	let accounts: Repositories["accounts"];

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		({ accounts } = await store.empty());
	});

	it("reads a saved account back by id and by email", async () => {
		const account = Account.create({ id: uuidv7(), email: ANE, now: new Date() });

		expect(await accounts.save(account)).toEqual({ status: "saved" });

		expect(await accounts.findById(account.id)).toEqual(account);
		expect(await accounts.findByEmail(ANE)).toEqual(account);
	});

	it("finds nothing for an unknown id or address", async () => {
		expect(await accounts.findById(uuidv7())).toBeUndefined();
		expect(await accounts.findByEmail(ANE)).toBeUndefined();
	});

	it("saves an account again in place", async () => {
		const account = Account.create({ id: uuidv7(), email: ANE, now: new Date() });
		await accounts.save(account);

		expect(await accounts.save(account)).toEqual({ status: "saved" });
		expect(await accounts.findByEmail(ANE)).toEqual(account);
	});

	it("refuses a second account for an address that has one, and keeps the first", async () => {
		const first = Account.create({ id: uuidv7(), email: ANE, now: new Date() });
		await accounts.save(first);

		const second = await accounts.save(
			Account.create({ id: uuidv7(), email: ANE, now: new Date() }),
		);

		expect(second).toEqual({ status: "conflict" });
		expect(await accounts.findByEmail(ANE)).toEqual(first);
	});

	it("saves only one of two accounts for one address saved at once", async () => {
		const both = [
			Account.create({ id: uuidv7(), email: ANE, now: new Date() }),
			Account.create({ id: uuidv7(), email: ANE, now: new Date() }),
		];

		const results = await Promise.all(
			both.map(async (account) => await accounts.save(account)),
		);

		expect(results.map(({ status }) => status).toSorted()).toEqual(["conflict", "saved"]);
		const saved = both[results.findIndex(({ status }) => status === "saved")];
		expect(await accounts.findByEmail(ANE)).toEqual(saved);
	});
});
