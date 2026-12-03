import { uuidv7 } from "@/shared/db/uuidv7";

import type { AccountRepository } from "../application/account-repository";
import { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/** Accounts kept in memory, for tests. They are immutable, so the instances are kept as given. */
export class InMemoryAccountRepository implements AccountRepository {
	readonly #accounts = new Map<string, Account>();

	async save(account: Account): Promise<void> {
		this.#accounts.set(account.id, account);
		await Promise.resolve();
	}

	async findByEmail(email: EmailAddress): Promise<Account | undefined> {
		return await Promise.resolve(
			[...this.#accounts.values()].find((account) => account.email === email),
		);
	}

	/** Saves a new account for an address, as signing up will, and gives it back. */
	async seed(email: EmailAddress): Promise<Account> {
		const account = Account.create({ id: uuidv7(), email });
		await this.save(account);
		return account;
	}

	/** Deletes an account, as deleting it from the dashboard will. */
	delete(id: string): void {
		this.#accounts.delete(id);
	}
}
