import { Query } from "@/shared/building-blocks";

import type { AccountRepository } from "./account-repository";

/** The ids that name an account, in no particular order. */
export interface ListExistingAccountsResult {
	readonly status: "listed";
	readonly accountIds: readonly string[];
}

/**
 * Which of the account ids it is given still name an account: how the nightly reconciliation tells
 * the owners of another slice's data that are gone, without that slice reading the accounts table.
 */
export class ListExistingAccounts extends Query<readonly string[], ListExistingAccountsResult> {
	readonly #accounts: AccountRepository;

	constructor(accounts: AccountRepository) {
		super();
		this.#accounts = accounts;
	}

	protected async handle(accountIds: readonly string[]): Promise<ListExistingAccountsResult> {
		return { status: "listed", accountIds: await this.#accounts.existingIds(accountIds) };
	}
}
