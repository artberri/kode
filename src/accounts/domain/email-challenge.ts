import type { EmailAddress } from "./email-address";

/** What an email challenge proves the address for. */
export const CHALLENGE_PURPOSES = [
	"sign-up",
	"sign-in",
	"reauthentication",
	"email-change",
] as const;

export type ChallengePurpose = (typeof CHALLENGE_PURPOSES)[number];

/** A challenge can be completed for 15 minutes after it was made. */
export const CHALLENGE_LIFETIME_MS = 15 * 60 * 1000;

/** After this many wrong codes, a challenge is dead: neither its code nor its link works. */
export const MAX_FAILED_GUESSES = 5;

/** What an email challenge is made of: what `restore` takes. */
export interface EmailChallengeProps {
	/** A UUIDv7, which the browser that asked holds to complete the challenge by code. */
	readonly id: string;
	readonly purpose: ChallengePurpose;
	readonly email: EmailAddress;
	/** The account it signs in to; none for a sign-up. */
	readonly accountId: string | null;
	/** The SHA-256 of the link's token, in hex. */
	readonly tokenHash: string;
	/** The HMAC-SHA-256 of the code under a secret, in hex. */
	readonly codeHmac: string;
	readonly failedGuesses: number;
	readonly expiresAt: Date;
}

/** What a new challenge starts from: a sign-up has no account yet, every other purpose has one. */
export type NewEmailChallenge = (
	| { readonly purpose: "sign-up"; readonly accountId: null }
	| { readonly purpose: Exclude<ChallengePurpose, "sign-up">; readonly accountId: string }
) & {
	readonly id: string;
	readonly email: EmailAddress;
	readonly tokenHash: string;
	readonly codeHmac: string;
	readonly now: Date;
};

/**
 * A link and a 6-digit code sent to an address to prove who owns it, valid 15 minutes and used
 * once: completing it deletes it. It holds neither as sent, only the token's hash and the code's
 * HMAC (docs/decisions/0018-accounts-and-sign-in.md). It is immutable: frozen once built, and a
 * change returns a new challenge (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class EmailChallenge implements EmailChallengeProps {
	/** Only for its type: a private member makes `EmailChallenge` nominal. */
	declare private readonly nominal: never;

	readonly id: string;
	readonly purpose: ChallengePurpose;
	readonly email: EmailAddress;
	readonly accountId: string | null;
	readonly tokenHash: string;
	readonly codeHmac: string;
	readonly failedGuesses: number;
	/** A copy of the date it was given: `Object.freeze` can't stop a `Date` changing, so leave it as is. */
	readonly expiresAt: Date;

	private constructor(props: EmailChallengeProps) {
		this.id = props.id;
		this.purpose = props.purpose;
		this.email = props.email;
		this.accountId = props.accountId;
		this.tokenHash = props.tokenHash;
		this.codeHmac = props.codeHmac;
		this.failedGuesses = props.failedGuesses;
		this.expiresAt = new Date(props.expiresAt);
		Object.freeze(this);
	}

	/** A new challenge, expiring 15 minutes from `now`, with no wrong guesses yet. */
	static create({ now, ...challenge }: NewEmailChallenge): EmailChallenge {
		return new EmailChallenge({
			...challenge,
			failedGuesses: 0,
			expiresAt: new Date(now.getTime() + CHALLENGE_LIFETIME_MS),
		});
	}

	/** A challenge as it was stored. */
	static restore(props: EmailChallengeProps): EmailChallenge {
		return new EmailChallenge(props);
	}
}
