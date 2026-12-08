import { eq } from "drizzle-orm";
import { type DrizzleD1Database, drizzle } from "drizzle-orm/d1";

import type { SaveResult } from "@/shared/building-blocks";
import { excludedColumnsExcept } from "@/shared/db/excluded-columns";
import { accounts } from "@/shared/db/schema";
import { isUniqueViolation } from "@/shared/db/unique-violation";

import type { AccountRepository } from "../application/account-repository";
import { Account } from "../domain/account";
import type { EmailAddress } from "../domain/email-address";
import { storedEmail } from "./stored-email";

/**
 * Accounts in D1's `accounts` table, whose unique index on `email` decides who gets an address.
 * Deleting one deletes its sessions and challenges, which reference it `ON DELETE CASCADE`.
 */
export class D1AccountRepository implements AccountRepository {
	readonly #db: DrizzleD1Database;

	constructor(database: D1Database) {
		this.#db = drizzle(database);
	}

	async save(account: Account): Promise<SaveResult> {
		try {
			await this.#db
				.insert(accounts)
				.values({
					id: account.id,
					email: account.email,
					termsAcceptedAt: account.termsAcceptedAt,
					termsVersion: account.termsVersion,
					createdAt: account.createdAt,
				})
				.onConflictDoUpdate({
					target: accounts.id,
					set: excludedColumnsExcept(accounts, ["id", "createdAt"]),
				});
		} catch (error) {
			if (isUniqueViolation(error)) {
				return { status: "conflict" };
			}
			throw error;
		}
		return { status: "saved" };
	}

	async delete(id: string): Promise<void> {
		await this.#db.delete(accounts).where(eq(accounts.id, id));
	}

	async findById(id: string): Promise<Account | undefined> {
		const [row] = await this.#db.select().from(accounts).where(eq(accounts.id, id));
		return row === undefined ? undefined : toAccount(row);
	}

	async findByEmail(email: EmailAddress): Promise<Account | undefined> {
		const [row] = await this.#db.select().from(accounts).where(eq(accounts.email, email));
		return row === undefined ? undefined : toAccount(row);
	}
}

function toAccount(row: typeof accounts.$inferSelect): Account {
	return Account.restore({
		id: row.id,
		email: storedEmail(row.email),
		createdAt: row.createdAt,
		termsAcceptedAt: row.termsAcceptedAt,
		termsVersion: row.termsVersion,
	});
}
