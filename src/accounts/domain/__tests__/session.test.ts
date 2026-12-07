import { describe, expect, it } from "vitest";

import {
	RECENT_SIGN_IN_MS,
	Session,
	SESSION_IDLE_MS,
	SESSION_MAX_MS,
	type SessionProps,
} from "../session";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const SIGNED_IN_AT = new Date("2026-12-01T10:00:00Z");

function at(offsetMs: number): Date {
	return new Date(SIGNED_IN_AT.getTime() + offsetMs);
}

const PROPS: SessionProps = {
	id: "0193a1b2-0000-7000-8000-000000000001",
	idHash: "a".repeat(64),
	accountId: "0193a1b2-0000-7000-8000-000000000002",
	signedInAt: SIGNED_IN_AT,
	lastUsedAt: SIGNED_IN_AT,
	expiresAt: at(SESSION_IDLE_MS),
};

function created(): Session {
	return Session.create({
		id: PROPS.id,
		idHash: PROPS.idHash,
		accountId: PROPS.accountId,
		now: SIGNED_IN_AT,
	});
}

describe("Session", () => {
	it("lasts 14 days from sign-in, and never more than 90", () => {
		expect([SESSION_IDLE_MS, SESSION_MAX_MS]).toStrictEqual([14 * DAY_MS, 90 * DAY_MS]);
		expect(created()).toStrictEqual(Session.restore(PROPS));
	});

	it("is frozen, and keeps its own copies of the dates it was given", () => {
		const props = { ...PROPS, lastUsedAt: new Date(PROPS.lastUsedAt) };
		const session = Session.restore(props);

		props.lastUsedAt.setTime(0);

		expect(Object.isFrozen(session)).toBe(true);
		expect(session.lastUsedAt).toStrictEqual(SIGNED_IN_AT);
	});

	it("is expired from the instant it expires", () => {
		const session = created();

		expect(session.isExpired(at(SESSION_IDLE_MS - 1))).toBe(false);
		expect(session.isExpired(at(SESSION_IDLE_MS))).toBe(true);
	});

	it("is due for renewal a day after its last use, not before", () => {
		const session = created();

		expect(session.isDueForRenewal(at(DAY_MS - 1))).toBe(false);
		expect(session.isDueForRenewal(at(DAY_MS))).toBe(true);
	});

	it("lasts 14 days from its last use once renewed a day or more after it", () => {
		const renewed = created().renew(at(DAY_MS));

		expect(renewed).toStrictEqual(
			Session.restore({
				...PROPS,
				lastUsedAt: at(DAY_MS),
				expiresAt: at(DAY_MS + SESSION_IDLE_MS),
			}),
		);
	});

	it("signed in recently for 10 minutes after sign-in, not from then on", () => {
		const session = created();

		expect(RECENT_SIGN_IN_MS).toBe(10 * 60 * 1000);
		expect(session.signedInRecently(at(9 * 60 * 1000))).toBe(true);
		expect(session.signedInRecently(at(RECENT_SIGN_IN_MS - 1))).toBe(true);
		expect(session.signedInRecently(at(RECENT_SIGN_IN_MS))).toBe(false);
		expect(session.signedInRecently(at(11 * 60 * 1000))).toBe(false);
	});

	it("counts as signed in at the instant it is marked so, lasting 14 days from then", () => {
		const session = created().renew(at(DAY_MS));

		const marked = session.markSignedIn(at(2 * DAY_MS));

		expect(marked).toStrictEqual(
			Session.restore({
				...PROPS,
				signedInAt: at(2 * DAY_MS),
				lastUsedAt: at(2 * DAY_MS),
				expiresAt: at(2 * DAY_MS + SESSION_IDLE_MS),
			}),
		);
		expect(marked.signedInRecently(at(2 * DAY_MS + 9 * 60 * 1000))).toBe(true);
	});

	it("never lasts past 90 days after sign-in, however recently renewed", () => {
		const session = Session.restore({
			...PROPS,
			lastUsedAt: at(80 * DAY_MS),
			expiresAt: at(SESSION_MAX_MS),
		});

		const renewed = session.renew(at(85 * DAY_MS));

		expect(renewed.lastUsedAt).toStrictEqual(at(85 * DAY_MS));
		expect(renewed.expiresAt).toStrictEqual(at(SESSION_MAX_MS));
	});
});
