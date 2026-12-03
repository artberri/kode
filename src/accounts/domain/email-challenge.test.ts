import { describe, expect, it } from "vitest";

import { type EmailAddress, parseEmailAddress } from "./email-address";
import { EmailChallenge, type EmailChallengeProps } from "./email-challenge";

/** An address the test knows is valid. */
function address(input: string): EmailAddress {
	const parsed = parseEmailAddress(input);
	if (parsed === undefined) {
		throw new Error(`${input} is not an email address`);
	}
	return parsed;
}

const EMAIL = address("ane@kode.eus");
const NOW = new Date("2026-12-01T10:00:00Z");

const PROPS: EmailChallengeProps = {
	id: "0193a1b2-0000-7000-8000-000000000001",
	purpose: "sign-in",
	email: EMAIL,
	accountId: "0193a1b2-0000-7000-8000-000000000002",
	tokenHash: "a".repeat(64),
	codeHmac: "b".repeat(64),
	failedGuesses: 2,
	expiresAt: new Date("2026-12-01T10:15:00Z"),
};

describe("EmailChallenge", () => {
	it("creates a challenge that expires in 15 minutes, with no wrong guesses yet", () => {
		const challenge = EmailChallenge.create({
			id: PROPS.id,
			purpose: "sign-up",
			accountId: null,
			email: EMAIL,
			tokenHash: PROPS.tokenHash,
			codeHmac: PROPS.codeHmac,
			now: NOW,
		});

		expect(challenge).toStrictEqual(
			EmailChallenge.restore({
				...PROPS,
				purpose: "sign-up",
				accountId: null,
				failedGuesses: 0,
				expiresAt: new Date("2026-12-01T10:15:00Z"),
			}),
		);
	});

	it("restores a challenge as it was stored", () => {
		expect(EmailChallenge.restore(PROPS)).toMatchObject(PROPS);
	});

	it("can be completed until it expires, 15 minutes after it was made", () => {
		const challenge = EmailChallenge.restore({ ...PROPS, failedGuesses: 0 });

		expect(challenge.failure(new Date("2026-12-01T10:14:59.999Z"))).toBeUndefined();
		expect(challenge.failure(new Date("2026-12-01T10:15:00Z"))).toBe("expired");
	});

	it("is dead after 5 wrong codes, even before it expires", () => {
		const challenge = EmailChallenge.restore({ ...PROPS, failedGuesses: 4 }).withWrongGuess();

		expect(challenge.failedGuesses).toBe(5);
		expect(challenge.failure(NOW)).toBe("dead");
	});

	it("matches only the code whose HMAC it holds", () => {
		const challenge = EmailChallenge.restore(PROPS);

		expect(challenge.matchesCode("b".repeat(64))).toBe(true);
		expect(challenge.matchesCode(`${"b".repeat(63)}c`)).toBe(false);
		expect(challenge.matchesCode("b".repeat(63))).toBe(false);
	});

	it("is frozen, and keeps its own copy of the date it was given", () => {
		const props = { ...PROPS, expiresAt: new Date(PROPS.expiresAt) };
		const challenge = EmailChallenge.restore(props);

		props.expiresAt.setTime(0);

		expect(Object.isFrozen(challenge)).toBe(true);
		expect(challenge.expiresAt).toStrictEqual(new Date("2026-12-01T10:15:00Z"));
	});
});
