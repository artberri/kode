import { describe, expect, it } from "vitest";

import { type EmailAddress, parseEmailAddress } from "../email-address";
import { EmailChallenge, type EmailChallengeProps } from "../email-challenge";
import { TERMS_VERSION } from "../terms";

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
	termsVersion: null,
	codeHmac: "b".repeat(64),
	guesses: 2,
	expiresAt: new Date("2026-12-01T10:15:00Z"),
};

describe("EmailChallenge", () => {
	it("creates a sign-up challenge that expires in 15 minutes, with no guesses yet and the terms in force", () => {
		const challenge = EmailChallenge.create({
			id: PROPS.id,
			purpose: "sign-up",
			accountId: null,
			email: EMAIL,
			codeHmac: PROPS.codeHmac,
			now: NOW,
		});

		expect(challenge).toStrictEqual(
			EmailChallenge.restore({
				...PROPS,
				purpose: "sign-up",
				accountId: null,
				termsVersion: TERMS_VERSION,
				guesses: 0,
				expiresAt: new Date("2026-12-01T10:15:00Z"),
			}),
		);
	});

	it("carries no terms version for any purpose but sign-up", () => {
		const challenge = EmailChallenge.create({
			id: PROPS.id,
			purpose: "sign-in",
			accountId: "0193a1b2-0000-7000-8000-000000000002",
			email: EMAIL,
			codeHmac: PROPS.codeHmac,
			now: NOW,
		});

		expect(challenge.termsVersion).toBeNull();
	});

	it("keeps its terms version after a guess", () => {
		const challenge = EmailChallenge.restore({
			...PROPS,
			purpose: "sign-up",
			accountId: null,
			termsVersion: TERMS_VERSION,
		});

		expect(challenge.withGuess().termsVersion).toBe(TERMS_VERSION);
	});

	it("restores a challenge as it was stored", () => {
		expect(EmailChallenge.restore(PROPS)).toMatchObject(PROPS);
	});

	it("can be completed until it expires, 15 minutes after it was made", () => {
		const challenge = EmailChallenge.restore({ ...PROPS, guesses: 0 });

		expect(challenge.failure(new Date("2026-12-01T10:14:59.999Z"))).toBeUndefined();
		expect(challenge.failure(new Date("2026-12-01T10:15:00Z"))).toBe("expired");
	});

	it("is dead once it has had 5 guesses, even before it expires", () => {
		const challenge = EmailChallenge.restore({ ...PROPS, guesses: 4 }).withGuess();

		expect(challenge.guesses).toBe(5);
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
