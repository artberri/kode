import type { EmailAddress } from "../domain/email-address";
import type { EmailChallenge } from "../domain/email-challenge";

/** Where email challenges are kept. */
export interface EmailChallengeStore {
	/** Stores a challenge and voids every earlier one for its address, in one step. */
	add(challenge: EmailChallenge): Promise<void>;
	/** Voids every challenge for an address. */
	voidAllFor(email: EmailAddress): Promise<void>;
}
