import type { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/**
 * What saving an account answers: `email-taken` when another account holds its address, as when
 * two sign-ups for one address complete at the same instant; the database's unique index decides
 * (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export type AccountSaveResult = "saved" | "email-taken";

/** Where accounts are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). */
export interface AccountRepository {
	/** Stores the account, replacing what was stored under its id, unless another holds its address. */
	save(account: Account): Promise<AccountSaveResult>;
	findById(id: string): Promise<Account | undefined>;
	findByEmail(email: EmailAddress): Promise<Account | undefined>;
}
