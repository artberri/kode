import { describe, expect, it } from "vitest";

import { type EmailAddress, parseEmailAddress } from "./email-address";
import { EmailChallenge, type EmailChallengeSnapshot } from "./email-challenge";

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

const SNAPSHOT: EmailChallengeSnapshot = {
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
			id: SNAPSHOT.id,
			purpose: "sign-up",
			accountId: null,
			email: EMAIL,
			tokenHash: SNAPSHOT.tokenHash,
			codeHmac: SNAPSHOT.codeHmac,
			now: NOW,
		});

		expect(challenge.toSnapshot()).toStrictEqual({
			id: SNAPSHOT.id,
			purpose: "sign-up",
			accountId: null,
			email: EMAIL,
			tokenHash: SNAPSHOT.tokenHash,
			codeHmac: SNAPSHOT.codeHmac,
			failedGuesses: 0,
			expiresAt: new Date("2026-12-01T10:15:00Z"),
		});
	});

	it("restores a challenge as it was stored", () => {
		expect(EmailChallenge.restore(SNAPSHOT).toSnapshot()).toStrictEqual(SNAPSHOT);
	});

	it("can't be changed through a date it hands out, nor through the snapshot it came from", () => {
		const snapshot = { ...SNAPSHOT, expiresAt: new Date(SNAPSHOT.expiresAt) };
		const challenge = EmailChallenge.restore(snapshot);

		challenge.expiresAt.setTime(0);
		snapshot.expiresAt.setTime(0);

		expect(challenge.expiresAt).toStrictEqual(new Date("2026-12-01T10:15:00Z"));
	});
});
