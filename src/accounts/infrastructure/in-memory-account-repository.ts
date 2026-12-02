import { uuidv7 } from "@/shared/db/uuidv7";

import type { AccountRepository } from "../application/account-repository";
import { Account, type AccountSnapshot } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";

/** Accounts kept in memory as snapshots, the way a database keeps rows, for tests. */
export class InMemoryAccountRepository implements AccountRepository {
	readonly #rows = new Map<string, AccountSnapshot>();

	async save(account: Account): Promise<void> {
		this.#rows.set(account.id, account.toSnapshot());
		await Promise.resolve();
	}

	async findByEmail(email: EmailAddress): Promise<Account | undefined> {
		const row = [...this.#rows.values()].find((candidate) => candidate.email === email);
		return await Promise.resolve(row === undefined ? undefined : Account.restore(row));
	}

	/** Saves a new account for an address, as signing up will, and gives it back. */
	async seed(email: EmailAddress): Promise<Account> {
		const account = Account.create({ id: uuidv7(), email });
		await this.save(account);
		return account;
	}

	/** Deletes an account, as deleting it from the dashboard will. */
	delete(id: string): void {
		this.#rows.delete(id);
	}
}
