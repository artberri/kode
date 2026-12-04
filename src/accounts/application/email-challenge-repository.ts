import { Repository } from "@/shared/building-blocks";

import type { EmailAddress } from "../domain/email-address";
import type { EmailChallenge } from "../domain/email-challenge";

/** Where email challenges are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). */
export abstract class EmailChallengeRepository extends Repository<EmailChallenge> {
	abstract findById(id: string): Promise<EmailChallenge | undefined>;
	/** The challenge whose link token hashes to `tokenHash`. */
	abstract findByTokenHash(tokenHash: string): Promise<EmailChallenge | undefined>;
	abstract delete(id: string): Promise<void>;
	/**
	 * Counts one more typed code for the challenge, atomically, and gives the new count, or
	 * `undefined` when the challenge is gone. Codes typed at the same instant each get their own
	 * count, so no more than `MAX_GUESSES` are ever compared.
	 */
	abstract countGuess(id: string): Promise<number | undefined>;
	/** Deletes every challenge for an address. */
	abstract deleteByEmail(email: EmailAddress): Promise<void>;
	/** Deletes every challenge that expired at or before `instant`, and answers how many it deleted. */
	abstract deleteExpiredBy(instant: Date): Promise<number>;
}
