import type { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/** Where accounts are kept. */
export interface AccountStore {
	findByEmail(email: EmailAddress): Promise<Account | undefined>;
	/** Creates the account for an address, or returns the one it already has, even when two arrive at once. */
	createOrGet(email: EmailAddress): Promise<Account>;
}
