import type { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/** Where accounts are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). */
export interface AccountRepository {
	/** Stores the account, replacing what was stored under its id. */
	save(account: Account): Promise<void>;
	findByEmail(email: EmailAddress): Promise<Account | undefined>;
}
