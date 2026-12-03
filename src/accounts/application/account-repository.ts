import type { Repository } from "@/shared/building-blocks";

import type { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/**
 * Where accounts are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). Saving
 * answers `conflict` when another account holds the address, as when two sign-ups for one address
 * complete at the same instant: the database's unique index decides.
 */
export interface AccountRepository extends Repository<Account> {
	findById(id: string): Promise<Account | undefined>;
	findByEmail(email: EmailAddress): Promise<Account | undefined>;
}
