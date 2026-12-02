import { uuidv7 } from "@/shared/db/uuidv7";

import type { AccountStore } from "../application/account-store";
import type { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/** Accounts kept in memory, for tests. */
export class InMemoryAccountStore implements AccountStore {
	readonly #accounts = new Map<EmailAddress, Account>();

	async findByEmail(email: EmailAddress): Promise<Account | undefined> {
		return await Promise.resolve(this.#accounts.get(email));
	}

	async createOrGet(email: EmailAddress): Promise<Account> {
		const account = this.#accounts.get(email) ?? { id: uuidv7(), email };
		this.#accounts.set(email, account);
		return await Promise.resolve(account);
	}

	/** Deletes an address's account, as deleting it from the dashboard will. */
	delete(email: EmailAddress): void {
		this.#accounts.delete(email);
	}
}
