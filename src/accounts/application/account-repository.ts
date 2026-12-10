import { Repository } from "@/shared/building-blocks";

import type { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/**
 * Where accounts are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). Saving
 * answers `conflict` when another account holds the address, as when two sign-ups for one address
 * complete at the same instant: the database's unique index decides.
 */
export abstract class AccountRepository extends Repository<Account> {
	abstract findById(id: string): Promise<Account | undefined>;
	abstract findByEmail(email: EmailAddress): Promise<Account | undefined>;
	/** The ids it is given that name an account, in no particular order. */
	abstract existingIds(ids: readonly string[]): Promise<readonly string[]>;
	/** Deletes the account with everything it owns in the slice's store: its sessions and challenges. */
	abstract delete(id: string): Promise<void>;
}
