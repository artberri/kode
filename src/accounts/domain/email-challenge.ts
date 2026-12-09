import type { EmailAddress } from "./email-address";
import { TERMS_VERSION } from "./terms";

/** What an email challenge proves the address for. */
export const CHALLENGE_PURPOSES = [
	"sign-up",
	"sign-in",
	"reauthentication",
	"email-change",
] as const;

export type ChallengePurpose = (typeof CHALLENGE_PURPOSES)[number];

/** Why a challenge can no longer be completed, whatever is offered for it. */
export type ChallengeFailure = "expired" | "dead";

/** A challenge can be completed for 15 minutes after it was made. */
export const CHALLENGE_LIFETIME_MS = 15 * 60 * 1000;

/**
 * A challenge's row, with the address it holds, is deleted a day after the challenge was made,
 * whether or not anyone completed it (a completed one is already gone).
 */
export const CHALLENGE_KEPT_MS = 24 * 60 * 60 * 1000;

/**
 * A challenge compares at most this many typed codes; once it has had them all, it is dead: not even
 * its right code works.
 */
export const MAX_GUESSES = 5;

/** What an email challenge is made of: what `restore` takes. */
export interface EmailChallengeProps {
	/** A UUIDv7, which the browser that asked holds to complete the challenge by code. */
	readonly id: string;
	readonly purpose: ChallengePurpose;
	readonly email: EmailAddress;
	/** The account it signs in to; none for a sign-up. */
	readonly accountId: string | null;
	/** The version of the terms a sign-up accepted, which the account it creates records; none otherwise. */
	readonly termsVersion: string | null;
	/** The HMAC-SHA-256 of the code under a secret, in hex. */
	readonly codeHmac: string;
	/** How many codes were typed for it, the right one included: each is counted before it is compared. */
	readonly guesses: number;
	readonly expiresAt: Date;
}

/** What a new challenge starts from: a sign-up has no account yet, every other purpose has one. */
export type NewEmailChallenge = (
	| { readonly purpose: "sign-up"; readonly accountId: null }
	| { readonly purpose: Exclude<ChallengePurpose, "sign-up">; readonly accountId: string }
) & {
	readonly id: string;
	readonly email: EmailAddress;
	readonly codeHmac: string;
	readonly now: Date;
};

/**
 * A 6-digit code sent to an address to prove who owns it, valid 15 minutes and used once, only in
 * the browser that asked: completing it deletes it. It holds the code only as its HMAC, never as
 * sent (docs/decisions/0018-accounts-and-sign-in.md, docs/decisions/0025-sign-in-by-code-only.md).
 * It is immutable: frozen once built, and a
 * change returns a new challenge (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class EmailChallenge implements EmailChallengeProps {
	/** Only for its type: a private member makes `EmailChallenge` nominal. */
	declare private readonly nominal: never;

	readonly id: string;
	readonly purpose: ChallengePurpose;
	readonly email: EmailAddress;
	readonly accountId: string | null;
	readonly termsVersion: string | null;
	readonly codeHmac: string;
	/** How many codes were typed for it, the right one included: each is counted before it is compared. */
	readonly guesses: number;
	/** A copy of the date it was given: `Object.freeze` can't stop a `Date` changing, so leave it as is. */
	readonly expiresAt: Date;

	private constructor(props: EmailChallengeProps) {
		this.id = props.id;
		this.purpose = props.purpose;
		this.email = props.email;
		this.accountId = props.accountId;
		this.termsVersion = props.termsVersion;
		this.codeHmac = props.codeHmac;
		this.guesses = props.guesses;
		this.expiresAt = new Date(props.expiresAt);
		Object.freeze(this);
	}

	/**
	 * A new challenge, expiring 15 minutes from `now`, with no guesses yet. A sign-up is only asked
	 * for with the terms accepted, so its challenge carries the version in force.
	 */
	static create({ now, ...challenge }: NewEmailChallenge): EmailChallenge {
		return new EmailChallenge({
			...challenge,
			termsVersion: challenge.purpose === "sign-up" ? TERMS_VERSION : null,
			guesses: 0,
			expiresAt: new Date(now.getTime() + CHALLENGE_LIFETIME_MS),
		});
	}

	/** A challenge as it was stored. */
	static restore(props: EmailChallengeProps): EmailChallenge {
		return new EmailChallenge(props);
	}

	/** Why the challenge can't be completed at `now`, or `undefined` when it can. */
	failure(now: Date): ChallengeFailure | undefined {
		if (this.guesses >= MAX_GUESSES) {
			return "dead";
		}
		return now.getTime() >= this.expiresAt.getTime() ? "expired" : undefined;
	}

	/**
	 * Whether a typed code's HMAC is the one stored, compared in constant time, so how long the check
	 * takes says nothing about how much of it matched.
	 */
	matchesCode(codeHmac: string): boolean {
		if (codeHmac.length !== this.codeHmac.length) {
			return false;
		}
		let difference = 0;
		for (let index = 0; index < codeHmac.length; index += 1) {
			difference |=
				(codeHmac.codePointAt(index) ?? 0) ^ (this.codeHmac.codePointAt(index) ?? 0);
		}
		return difference === 0;
	}

	/** The challenge after one more typed code. */
	withGuess(): EmailChallenge {
		return new EmailChallenge({
			id: this.id,
			purpose: this.purpose,
			email: this.email,
			accountId: this.accountId,
			termsVersion: this.termsVersion,
			codeHmac: this.codeHmac,
			guesses: this.guesses + 1,
			expiresAt: this.expiresAt,
		});
	}
}
