import type { EmailAddress } from "../domain/email-address";
import type { EmailChallenge } from "../domain/email-challenge";

/** Where email challenges are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). */
export interface EmailChallengeRepository {
	/** Stores the challenge, replacing what was stored under its id. */
	save(challenge: EmailChallenge): Promise<void>;
	/** Deletes every challenge for an address. */
	deleteByEmail(email: EmailAddress): Promise<void>;
}
