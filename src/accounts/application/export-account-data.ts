import { type Clock, Query } from "@/shared/building-blocks";

import type { AccountRepository } from "./account-repository";
import type { SessionRepository } from "./session-repository";

/** A browser signed in to the account, as its export shows it. */
export interface ExportedSession {
	readonly signedInAt: Date;
	readonly lastUsedAt: Date;
	readonly expiresAt: Date;
}

/**
 * The accounts slice's part of a person's data export (GDPR Art. 15 and 20): what they gave, their
 * address, and what was observed, their live sessions. Nothing secret: no cookie secret, hash or code.
 */
export interface AccountData {
	readonly account: {
		readonly email: string;
		readonly createdAt: Date;
		/** When it accepted the terms of use, and which version: `null` for an account made before. */
		readonly termsAcceptedAt: Date | null;
		readonly termsVersion: string | null;
	};
	readonly sessions: readonly ExportedSession[];
}

/**
 * Gathers the data the accounts slice holds about one account, or nothing for an account that
 * doesn't exist. A query, so it logs nothing.
 */
export class ExportAccountData extends Query<string, AccountData | undefined> {
	readonly #accounts: AccountRepository;
	readonly #sessions: SessionRepository;
	readonly #clock: Clock;

	constructor(accounts: AccountRepository, sessions: SessionRepository, clock: Clock) {
		super();
		this.#accounts = accounts;
		this.#sessions = sessions;
		this.#clock = clock;
	}

	protected async handle(accountId: string): Promise<AccountData | undefined> {
		const account = await this.#accounts.findById(accountId);
		if (account === undefined) {
			return undefined;
		}
		const sessions = await this.#sessions.findActiveByAccount(accountId, this.#clock.now());
		return {
			account: {
				email: account.email,
				createdAt: account.createdAt,
				termsAcceptedAt: account.termsAcceptedAt,
				termsVersion: account.termsVersion,
			},
			sessions: sessions.map(({ signedInAt, lastUsedAt, expiresAt }) => ({
				signedInAt,
				lastUsedAt,
				expiresAt,
			})),
		};
	}
}
