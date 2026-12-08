import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { Account } from "../../domain/account";
import type { EmailAddress } from "../../domain/email-address";
import { EmailChallenge, MAX_GUESSES } from "../../domain/email-challenge";
import { TERMS_VERSION } from "../../domain/terms";
import { emailAddress } from "../__testing__/helpers";
import {
	type OpenBackend,
	REPOSITORY_BACKENDS,
	type Repositories,
} from "../__testing__/repository-backends";

const NOW = new Date("2026-12-01T10:00:00.123Z");
const ANE = emailAddress("ane@kode.eus");
const JON = emailAddress("jon@kode.eus");

/** A new sign-up challenge, which has no account. */
function signUp(email: EmailAddress = JON): EmailChallenge {
	return EmailChallenge.create({
		id: uuidv7(),
		purpose: "sign-up",
		accountId: null,
		email,
		codeHmac: "c".repeat(64),
		now: NOW,
	});
}

describe.each(REPOSITORY_BACKENDS)("EmailChallengeRepository, $name", (backend) => {
	let store: OpenBackend;
	let challenges: Repositories["challenges"];
	let accountId: string;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		const repositories = await store.empty();
		({ challenges } = repositories);
		// A sign-in's challenge belongs to an account, which the database insists exists.
		const account = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: ANE,
			now: new Date(),
		});
		await repositories.accounts.save(account);
		accountId = account.id;
	});

	function signIn(): EmailChallenge {
		return EmailChallenge.create({
			id: uuidv7(),
			purpose: "sign-in",
			accountId,
			email: ANE,
			codeHmac: "d".repeat(64),
			now: NOW,
		});
	}

	it("reads a saved challenge back by id, with or without an account", async () => {
		const [up, inChallenge] = [signUp(), signIn()];

		expect(await challenges.save(up)).toEqual({ status: "saved" });
		expect(await challenges.save(inChallenge)).toEqual({ status: "saved" });

		expect(await challenges.findById(up.id)).toEqual(up);
		expect(await challenges.findById(inChallenge.id)).toEqual(inChallenge);
	});

	it("reads back the terms version a sign-up carries, and none for a sign-in", async () => {
		const [up, inChallenge] = [signUp(), signIn()];
		await challenges.save(up);
		await challenges.save(inChallenge);

		expect((await challenges.findById(up.id))?.termsVersion).toBe(TERMS_VERSION);
		expect((await challenges.findById(inChallenge.id))?.termsVersion).toBeNull();
	});

	it("finds nothing for an unknown id", async () => {
		expect(await challenges.findById(uuidv7())).toBeUndefined();
	});

	it("saves a challenge again in place", async () => {
		const challenge = signUp();
		await challenges.save(challenge);

		expect(await challenges.save(challenge.withGuess())).toEqual({ status: "saved" });

		expect(await challenges.findById(challenge.id)).toEqual(challenge.withGuess());
	});

	it("refuses a second challenge for an address that has one", async () => {
		const first = signUp(JON);
		await challenges.save(first);

		expect(await challenges.save(signUp(JON))).toEqual({ status: "conflict" });
		expect(await challenges.findById(first.id)).toEqual(first);
	});

	it("counts each guess and gives the new count, which the challenge then holds", async () => {
		const challenge = signUp();
		await challenges.save(challenge);

		expect(await challenges.countGuess(challenge.id)).toBe(1);
		expect(await challenges.countGuess(challenge.id)).toBe(2);
		expect(await challenges.findById(challenge.id)).toEqual(challenge.withGuess().withGuess());
	});

	it("gives each of several guesses at once its own count", async () => {
		const challenge = signUp();
		await challenges.save(challenge);

		const counts = await Promise.all(
			Array.from(
				{ length: MAX_GUESSES },
				async () => await challenges.countGuess(challenge.id),
			),
		);

		expect(counts.toSorted((a = 0, b = 0) => a - b)).toEqual([1, 2, 3, 4, 5]);
	});

	it("counts no guess for a challenge that is gone", async () => {
		expect(await challenges.countGuess(uuidv7())).toBeUndefined();
	});

	it("forgets a deleted challenge, and keeps the others", async () => {
		const [deleted, kept] = [signUp(), signIn()];
		await challenges.save(deleted);
		await challenges.save(kept);

		await challenges.delete(deleted.id);

		expect(await challenges.findById(deleted.id)).toBeUndefined();
		expect(await challenges.findById(kept.id)).toEqual(kept);
	});

	it("deletes an address's challenge, and keeps other addresses'", async () => {
		const [deleted, kept] = [signUp(), signIn()];
		await challenges.save(deleted);
		await challenges.save(kept);

		await challenges.deleteByEmail(JON);

		expect(await challenges.findById(deleted.id)).toBeUndefined();
		expect(await challenges.findById(kept.id)).toEqual(kept);
	});

	it("deletes the challenges expired by an instant, says how many, and keeps the others", async () => {
		const expired = signUp();
		const live = EmailChallenge.create({
			id: uuidv7(),
			purpose: "sign-in",
			accountId,
			email: ANE,
			codeHmac: "d".repeat(64),
			now: new Date(NOW.getTime() + 1),
		});
		await challenges.save(expired);
		await challenges.save(live);

		expect(await challenges.deleteExpiredBy(expired.expiresAt)).toBe(1);

		expect(await challenges.findById(expired.id)).toBeUndefined();
		expect(await challenges.findById(live.id)).toEqual(live);
	});

	it("deletes nothing, and says so, when no challenge has expired", async () => {
		await challenges.save(signUp());

		expect(await challenges.deleteExpiredBy(NOW)).toBe(0);
	});
});
