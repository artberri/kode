import type { Clock, SaveResult } from "@/shared/building-blocks";

import type { AccountRepository } from "../application/account-repository";
import { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";
import {
	deleteAccount,
	findAccountByEmail,
	findAccountById,
	findExistingAccountIds,
	saveAccount,
} from "./queries";
import { storedEmail } from "./stored-email";

/** An `accounts` row as the queries read it. */
type AccountRow = findAccountById.Row;

/**
 * Accounts in D1's `accounts` table, whose unique index on `email` decides who gets an address,
 * through the slice's Reylo queries (docs/decisions/0028-reylo-d1.md). `created_at` is the
 * account's own `createdAt`, which the domain keeps; `updated_at` is the `Clock`'s instant.
 * Deleting one deletes its sessions and challenges, which reference it `ON DELETE CASCADE`.
 */
export class D1AccountRepository implements AccountRepository {
	readonly #db: D1Database;
	readonly #clock: Clock;

	constructor(database: D1Database, clock: Clock) {
		this.#db = database;
		this.#clock = clock;
	}

	async save(account: Account): Promise<SaveResult> {
		const result = await saveAccount.try(this.#db, {
			id: account.id,
			email: account.email,
			terms_accepted_at: account.termsAcceptedAt.getTime(),
			terms_version: account.termsVersion,
			created_at: account.createdAt.getTime(),
			updated_at: this.#clock.now().getTime(),
		});
		if (result.error === undefined) {
			return { status: "saved" };
		}
		if (result.error.code === "SQLITE_CONSTRAINT_UNIQUE") {
			return { status: "conflict" };
		}
		throw new Error(`Saving an account failed: ${result.error.code}`, { cause: result.error });
	}

	/** One query for every id, passed as a JSON array: D1 binds at most 100 parameters to a query. */
	async existingIds(ids: readonly string[]): Promise<readonly string[]> {
		if (ids.length === 0) {
			return [];
		}
		const rows = await findExistingAccountIds.run(this.#db, { ids: JSON.stringify(ids) });
		return rows.map(({ id }) => id);
	}

	async delete(id: string): Promise<void> {
		await deleteAccount.run(this.#db, { id });
	}

	async findById(id: string): Promise<Account | undefined> {
		const row = await findAccountById.run(this.#db, { id });
		return row === null ? undefined : toAccount(row);
	}

	async findByEmail(email: EmailAddress): Promise<Account | undefined> {
		const row = await findAccountByEmail.run(this.#db, { email });
		return row === null ? undefined : toAccount(row);
	}
}

function toAccount(row: AccountRow): Account {
	return Account.restore({
		id: row.id,
		email: storedEmail(row.email),
		createdAt: new Date(row.created_at),
		termsAcceptedAt: new Date(row.terms_accepted_at),
		termsVersion: row.terms_version,
	});
}
