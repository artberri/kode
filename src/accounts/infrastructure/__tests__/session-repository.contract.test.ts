import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { Account } from "../../domain/account";
import { Session } from "../../domain/session";
import { TERMS_VERSION } from "../../domain/terms";
import { emailAddress } from "../__testing__/helpers";
import {
	type OpenBackend,
	REPOSITORY_BACKENDS,
	type Repositories,
} from "../__testing__/repository-backends";

const NOW = new Date("2026-12-01T10:00:00.123Z");
const DAY_MS = 24 * 60 * 60 * 1000;

describe.each(REPOSITORY_BACKENDS)("SessionRepository, $name", (backend) => {
	let store: OpenBackend;
	let sessions: Repositories["sessions"];
	let accounts: Repositories["accounts"];
	let accountId: string;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		const repositories = await store.empty();
		({ sessions, accounts } = repositories);
		// A session belongs to an account, which the database insists exists.
		const account = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: emailAddress("ane@kode.eus"),
			now: new Date(),
		});
		await accounts.save(account);
		accountId = account.id;
	});

	function newSession(idHash = "a".repeat(64)): Session {
		return Session.create({ id: uuidv7(), idHash, accountId, now: NOW });
	}

	it("reads a saved session back by the hash of its secret", async () => {
		const session = newSession();

		expect(await sessions.save(session)).toEqual({ status: "saved" });

		expect(await sessions.findByIdHash(session.idHash)).toEqual(session);
	});

	it("finds nothing for an unknown hash", async () => {
		expect(await sessions.findByIdHash("b".repeat(64))).toBeUndefined();
	});

	it("saves a renewed session in place of the old one", async () => {
		const session = newSession();
		await sessions.save(session);
		const renewed = session.renew(new Date(NOW.getTime() + DAY_MS));

		expect(await sessions.save(renewed)).toEqual({ status: "saved" });

		expect(await sessions.findByIdHash(session.idHash)).toEqual(renewed);
	});

	it("saves a session signed in again in place of the old one, with its new sign-in", async () => {
		const session = newSession();
		await sessions.save(session);
		const marked = session.markSignedIn(new Date(NOW.getTime() + DAY_MS));

		expect(await sessions.save(marked)).toEqual({ status: "saved" });

		expect(await sessions.findByIdHash(session.idHash)).toEqual(marked);
	});

	it("refuses a second session under the same hash", async () => {
		const first = newSession();
		await sessions.save(first);

		expect(await sessions.save(newSession(first.idHash))).toEqual({ status: "conflict" });
		expect(await sessions.findByIdHash(first.idHash)).toEqual(first);
	});

	it("forgets a deleted session, and keeps the others", async () => {
		const deleted = newSession("a".repeat(64));
		const kept = newSession("b".repeat(64));
		await sessions.save(deleted);
		await sessions.save(kept);

		await sessions.delete(deleted.id);

		expect(await sessions.findByIdHash(deleted.idHash)).toBeUndefined();
		expect(await sessions.findByIdHash(kept.idHash)).toEqual(kept);
	});

	it("deletes the sessions expired by an instant, says how many, and keeps the live ones", async () => {
		const expired = newSession("a".repeat(64));
		const live = Session.create({
			id: uuidv7(),
			idHash: "b".repeat(64),
			accountId,
			now: new Date(NOW.getTime() + 1),
		});
		await sessions.save(expired);
		await sessions.save(live);

		expect(await sessions.deleteExpiredBy(expired.expiresAt)).toBe(1);

		expect(await sessions.findByIdHash(expired.idHash)).toBeUndefined();
		expect(await sessions.findByIdHash(live.idHash)).toEqual(live);
	});

	it("finds an account's live sessions, oldest sign-in first, without expired or others'", async () => {
		const later = Session.create({
			id: uuidv7(),
			idHash: "b".repeat(64),
			accountId,
			now: new Date(NOW.getTime() + DAY_MS),
		});
		const earlier = newSession("a".repeat(64));
		const expired = Session.create({
			id: uuidv7(),
			idHash: "c".repeat(64),
			accountId,
			now: new Date(NOW.getTime() - 20 * DAY_MS),
		});
		const other = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: emailAddress("jon@kode.eus"),
			now: NOW,
		});
		await accounts.save(other);
		const othersSession = Session.create({
			id: uuidv7(),
			idHash: "d".repeat(64),
			accountId: other.id,
			now: NOW,
		});
		await Promise.all(
			[later, earlier, expired, othersSession].map(
				async (session) => await sessions.save(session),
			),
		);

		expect(await sessions.findActiveByAccount(accountId, NOW)).toEqual([earlier, later]);
	});

	it("finds no live sessions for an account with none", async () => {
		expect(await sessions.findActiveByAccount(accountId, NOW)).toEqual([]);
	});

	it("deletes every session of the account but the one kept, and leaves other accounts' alone", async () => {
		const kept = newSession("a".repeat(64));
		const ended = newSession("b".repeat(64));
		const alsoEnded = newSession("c".repeat(64));
		const other = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: emailAddress("jon@kode.eus"),
			now: NOW,
		});
		await accounts.save(other);
		const othersSession = Session.create({
			id: uuidv7(),
			idHash: "d".repeat(64),
			accountId: other.id,
			now: NOW,
		});
		await Promise.all(
			[kept, ended, alsoEnded, othersSession].map(
				async (session) => await sessions.save(session),
			),
		);

		await sessions.deleteAllForAccountExcept(accountId, kept.id);

		expect(await sessions.findByIdHash(kept.idHash)).toEqual(kept);
		expect(await sessions.findByIdHash(ended.idHash)).toBeUndefined();
		expect(await sessions.findByIdHash(alsoEnded.idHash)).toBeUndefined();
		expect(await sessions.findByIdHash(othersSession.idHash)).toEqual(othersSession);
	});

	it("deletes nothing, and says so, when no session has expired", async () => {
		await sessions.save(newSession());

		expect(await sessions.deleteExpiredBy(NOW)).toBe(0);
	});
});
