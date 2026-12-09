import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { uuidv7 } from "@/shared/db/uuidv7";

import { EmailChallenge } from "../../domain/email-challenge";
import { Session } from "../../domain/session";
import { emailAddress, newAccount } from "../__testing__/helpers";
import { D1AccountRepository } from "../d1-account-repository";
import { D1EmailChallengeRepository } from "../d1-email-challenge-repository";
import { D1SessionRepository } from "../d1-session-repository";

// The D1 adapters stamp each row with the `Clock`'s instant (docs/decisions/0028-reylo-d1.md): a
// first save sets `created_at` and `updated_at`, and a later one moves only `updated_at`. D1 only:
// the fakes the contract tests also run against keep no timestamps.

const FIRST = new Date("2026-12-01T10:00:00.123Z");
const LATER_MS = 60 * 60 * 1000;

interface Stamps {
	readonly created_at: number;
	readonly updated_at: number;
}

describe("the D1 adapters' timestamps", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	async function stampsOf(table: string, id: string): Promise<Stamps | null> {
		return await local.binding
			.prepare(`select created_at, updated_at from ${table} where id = ?`)
			.bind(id)
			.first<Stamps>();
	}

	it("sets both on an account's first save, then moves only updated_at", async () => {
		const clock = new FixedClock(FIRST);
		const accounts = new D1AccountRepository(local.binding, clock);
		const account = newAccount(uuidv7(), emailAddress("jon@kode.eus"), FIRST);

		await accounts.save(account);

		expect(await stampsOf("accounts", account.id)).toEqual({
			created_at: FIRST.getTime(),
			updated_at: FIRST.getTime(),
		});

		clock.advance(LATER_MS);
		await accounts.save(account);

		expect(await stampsOf("accounts", account.id)).toEqual({
			created_at: FIRST.getTime(),
			updated_at: FIRST.getTime() + LATER_MS,
		});
	});

	it("sets both on a session's first save, then moves only updated_at", async () => {
		const clock = new FixedClock(FIRST);
		const account = newAccount(uuidv7(), emailAddress("ane@kode.eus"), FIRST);
		await new D1AccountRepository(local.binding, clock).save(account);
		const sessions = new D1SessionRepository(local.binding, clock);
		const session = Session.create({
			id: uuidv7(),
			idHash: "a".repeat(64),
			accountId: account.id,
			now: FIRST,
		});

		await sessions.save(session);

		expect(await stampsOf("sessions", session.id)).toEqual({
			created_at: FIRST.getTime(),
			updated_at: FIRST.getTime(),
		});

		clock.advance(LATER_MS);
		await sessions.save(session);

		expect(await stampsOf("sessions", session.id)).toEqual({
			created_at: FIRST.getTime(),
			updated_at: FIRST.getTime() + LATER_MS,
		});
	});

	it("sets both on a challenge's first save, then moves only updated_at, also for a guess", async () => {
		const clock = new FixedClock(FIRST);
		const challenges = new D1EmailChallengeRepository(local.binding, clock);
		const challenge = EmailChallenge.create({
			id: uuidv7(),
			purpose: "sign-up",
			accountId: null,
			email: emailAddress("miren@kode.eus"),
			codeHmac: "c".repeat(64),
			now: FIRST,
		});

		await challenges.save(challenge);

		expect(await stampsOf("email_challenges", challenge.id)).toEqual({
			created_at: FIRST.getTime(),
			updated_at: FIRST.getTime(),
		});

		clock.advance(LATER_MS);
		await challenges.save(challenge);
		clock.advance(LATER_MS);
		await challenges.countGuess(challenge.id);

		expect(await stampsOf("email_challenges", challenge.id)).toEqual({
			created_at: FIRST.getTime(),
			updated_at: FIRST.getTime() + 2 * LATER_MS,
		});
	});
});
