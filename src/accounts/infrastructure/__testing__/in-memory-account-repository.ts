import type { SaveResult } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";

import type { AccountRepository } from "../../application/account-repository";
import { Account } from "../../domain/account";
import type { EmailAddress } from "../../domain/email-address";
import { TERMS_VERSION } from "../../domain/terms";

/** A fake that keeps what an account owns, which deleting the account deletes too. */
export interface OwnedByAccount {
	deleteAllOf(accountId: string): void;
}

/**
 * Accounts kept in memory, for tests. They are immutable, so the instances are kept as given.
 * Deleting one deletes what it owns in the fakes wired with `cascadesTo`, as D1's
 * `ON DELETE CASCADE` does.
 */
export class InMemoryAccountRepository implements AccountRepository {
	readonly #accounts = new Map<string, Account>();
	readonly #owned: OwnedByAccount[] = [];
	#beforeNextSave: (() => Promise<unknown>) | undefined;

	async save(account: Account): Promise<SaveResult> {
		const action = this.#beforeNextSave;
		this.#beforeNextSave = undefined;
		await action?.();
		// Checks and writes with no `await` in between, so two saves at once can't both pass, as the
		// database's unique index on the address guarantees.
		const holder = [...this.#accounts.values()].find(
			(stored) => stored.email === account.email,
		);
		if (holder !== undefined && holder.id !== account.id) {
			return { status: "conflict" };
		}
		this.#accounts.set(account.id, account);
		return { status: "saved" };
	}

	async findById(id: string): Promise<Account | undefined> {
		return await Promise.resolve(this.#accounts.get(id));
	}

	async findByEmail(email: EmailAddress): Promise<Account | undefined> {
		return await Promise.resolve(
			[...this.#accounts.values()].find((account) => account.email === email),
		);
	}

	/**
	 * Runs `action` just before the next save, as another request finishing in between would: the
	 * way a test makes two sign-ups for one address race.
	 */
	beforeNextSave(action: () => Promise<unknown>): void {
		this.#beforeNextSave = action;
	}

	/**
	 * Saves a new account for an address, created at `now` with the terms in force accepted, as
	 * signing up does, and gives it back.
	 */
	async seed(email: EmailAddress, now: Date = new Date()): Promise<Account> {
		const account = Account.create({
			id: uuidv7(now.getTime()),
			email,
			now,
			termsVersion: TERMS_VERSION,
		});
		if ((await this.save(account)).status !== "saved") {
			throw new Error("The address already has an account");
		}
		return account;
	}

	async existingIds(ids: readonly string[]): Promise<readonly string[]> {
		return await Promise.resolve(ids.filter((id) => this.#accounts.has(id)));
	}

	async delete(id: string): Promise<void> {
		this.#accounts.delete(id);
		for (const owned of this.#owned) {
			owned.deleteAllOf(id);
		}
		await Promise.resolve();
	}

	/** Wires the fakes whose entries belong to an account, so deleting it deletes them. */
	cascadesTo(...owned: readonly OwnedByAccount[]): void {
		this.#owned.push(...owned);
	}
}
