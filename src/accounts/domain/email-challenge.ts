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

/**
 * A link and a 6-digit code sent to an address to prove who owns it, valid 15 minutes and used
 * once: using either uses both. It holds neither as sent, only the token's hash and the code's HMAC
 * (docs/decisions/0018-accounts-and-sign-in.md).
 */
export interface EmailChallenge {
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
	readonly usedAt: Date | null;
}
