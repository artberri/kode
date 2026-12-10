import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { Account } from "../../domain/account";
import { EmailChallenge } from "../../domain/email-challenge";
import { Session } from "../../domain/session";
import { TERMS_VERSION } from "../../domain/terms";
import { emailAddress } from "../__testing__/helpers";
import {
	type OpenBackend,
	REPOSITORY_BACKENDS,
	type Repositories,
} from "../__testing__/repository-backends";

const ANE = emailAddress("ane@kode.eus");
const JON = emailAddress("jon@kode.eus");

describe.each(REPOSITORY_BACKENDS)("AccountRepository, $name", (backend) => {
	let store: OpenBackend;
	let accounts: Repositories["accounts"];
	let sessions: Repositories["sessions"];
	let challenges: Repositories["challenges"];

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		({ accounts, sessions, challenges } = await store.empty());
	});

	it("reads a saved account back by id and by email", async () => {
		const account = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: ANE,
			now: new Date(),
		});

		expect(await accounts.save(account)).toEqual({ status: "saved" });

		expect(await accounts.findById(account.id)).toEqual(account);
		expect(await accounts.findByEmail(ANE)).toEqual(account);
	});

	it("tells which of the ids it is given name an account", async () => {
		const ane = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: ANE,
			now: new Date(),
		});
		const jon = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: JON,
			now: new Date(),
		});
		await accounts.save(ane);
		await accounts.save(jon);
		await accounts.delete(jon.id);
		const unknown = uuidv7();

		expect(await accounts.existingIds([ane.id, jon.id, unknown])).toEqual([ane.id]);
		expect(await accounts.existingIds([])).toEqual([]);
	});

	it("reads back when an account accepted the terms and which version", async () => {
		const now = new Date("2026-12-09T10:00:00.123Z");
		const accepted = Account.create({
			id: uuidv7(),
			email: ANE,
			now,
			termsVersion: TERMS_VERSION,
		});
		await accounts.save(accepted);

		expect(await accounts.findById(accepted.id)).toEqual(accepted);
		expect(accepted).toMatchObject({ termsAcceptedAt: now, termsVersion: TERMS_VERSION });
	});

	it("keeps the terms acceptance when the account changes its address", async () => {
		const account = Account.create({
			id: uuidv7(),
			email: ANE,
			now: new Date(),
			termsVersion: TERMS_VERSION,
		});
		await accounts.save(account);

		await accounts.save(account.changeEmail(JON));

		expect(await accounts.findByEmail(JON)).toEqual(account.changeEmail(JON));
	});

	it("finds nothing for an unknown id or address", async () => {
		expect(await accounts.findById(uuidv7())).toBeUndefined();
		expect(await accounts.findByEmail(ANE)).toBeUndefined();
	});

	it("saves an account again in place", async () => {
		const account = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: ANE,
			now: new Date(),
		});
		await accounts.save(account);

		expect(await accounts.save(account)).toEqual({ status: "saved" });
		expect(await accounts.findByEmail(ANE)).toEqual(account);
	});

	it("refuses a second account for an address that has one, and keeps the first", async () => {
		const first = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: ANE,
			now: new Date(),
		});
		await accounts.save(first);

		const second = await accounts.save(
			Account.create({
				termsVersion: TERMS_VERSION,
				id: uuidv7(),
				email: ANE,
				now: new Date(),
			}),
		);

		expect(second).toEqual({ status: "conflict" });
		expect(await accounts.findByEmail(ANE)).toEqual(first);
	});

	it("saves only one of two accounts for one address saved at once", async () => {
		const both = [
			Account.create({
				termsVersion: TERMS_VERSION,
				id: uuidv7(),
				email: ANE,
				now: new Date(),
			}),
			Account.create({
				termsVersion: TERMS_VERSION,
				id: uuidv7(),
				email: ANE,
				now: new Date(),
			}),
		];

		const results = await Promise.all(
			both.map(async (account) => await accounts.save(account)),
		);

		expect(results.map(({ status }) => status).toSorted()).toEqual(["conflict", "saved"]);
		const saved = both[results.findIndex(({ status }) => status === "saved")];
		expect(await accounts.findByEmail(ANE)).toEqual(saved);
	});

	it("deletes an account with its sessions and challenges, and leaves other accounts' alone", async () => {
		const now = new Date();
		const ane = Account.create({ termsVersion: TERMS_VERSION, id: uuidv7(), email: ANE, now });
		const jon = Account.create({ termsVersion: TERMS_VERSION, id: uuidv7(), email: JON, now });
		await accounts.save(ane);
		await accounts.save(jon);
		const owned = (account: Account, label: string) => ({
			session: Session.create({
				id: uuidv7(),
				idHash: `${label}-hash`,
				accountId: account.id,
				now,
			}),
			challenge: EmailChallenge.create({
				id: uuidv7(),
				purpose: "reauthentication",
				accountId: account.id,
				email: account.email,
				codeHmac: `${label}-hmac`,
				now,
			}),
		});
		const [anes, jons] = [owned(ane, "ane"), owned(jon, "jon")];
		await Promise.all(
			[anes, jons].flatMap(({ session, challenge }) => [
				sessions.save(session),
				challenges.save(challenge),
			]),
		);

		await accounts.delete(ane.id);

		expect(await accounts.findById(ane.id)).toBeUndefined();
		expect(await accounts.findByEmail(ANE)).toBeUndefined();
		expect(await sessions.findByIdHash("ane-hash")).toBeUndefined();
		expect(await challenges.findById(anes.challenge.id)).toBeUndefined();
		expect(await accounts.findById(jon.id)).toEqual(jon);
		expect(await sessions.findByIdHash("jon-hash")).toEqual(jons.session);
		expect(await challenges.findById(jons.challenge.id)).toEqual(jons.challenge);
	});

	it("deletes nothing for an unknown id", async () => {
		const account = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: ANE,
			now: new Date(),
		});
		await accounts.save(account);

		await accounts.delete(uuidv7());

		expect(await accounts.findById(account.id)).toEqual(account);
	});
});
