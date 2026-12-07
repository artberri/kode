import { type Clock, Query } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { AccountRepository } from "./account-repository";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";

/** Who a browser is signed in as. */
export interface CurrentSessionResult {
	readonly accountId: string;
	readonly email: string;
	/** When the account was created, which its settings show. */
	readonly accountCreatedAt: Date;
	/** When the session signed in, so a sensitive action can ask for a recent sign-in. */
	readonly signedInAt: Date;
}

/**
 * Reads who the browser's session is signed in as, given its cookie's secret, renewing it as it is
 * used, or gives nothing for an unknown or expired session, or one whose account is gone. A query,
 * so it logs nothing, except a session it finds expired: the one port the base doesn't give it.
 */
export class CurrentSession extends Query<string, CurrentSessionResult | undefined> {
	readonly #sessions: SessionRepository;
	readonly #accounts: AccountRepository;
	readonly #hasher: SecretHasher;
	readonly #clock: Clock;
	readonly #logger: Logger;

	constructor(
		sessions: SessionRepository,
		accounts: AccountRepository,
		hasher: SecretHasher,
		clock: Clock,
		logger: Logger,
	) {
		super();
		this.#sessions = sessions;
		this.#accounts = accounts;
		this.#hasher = hasher;
		this.#clock = clock;
		this.#logger = logger;
	}

	protected async handle(sessionId: string): Promise<CurrentSessionResult | undefined> {
		const session = await this.#sessions.findByIdHash(await this.#hasher.hashToken(sessionId));
		if (session === undefined) {
			return undefined;
		}
		const now = this.#clock.now();
		if (session.isExpired(now)) {
			this.#logger.log({ event: "accounts.current_session", outcome: "expired" });
			return undefined;
		}
		const account = await this.#accounts.findById(session.accountId);
		if (account === undefined) {
			return undefined;
		}
		if (session.isDueForRenewal(now)) {
			await this.#sessions.save(session.renew(now));
		}
		return {
			accountId: account.id,
			email: account.email,
			accountCreatedAt: account.createdAt,
			signedInAt: session.signedInAt,
		};
	}
}
