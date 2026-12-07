import type { Clock } from "@/shared/building-blocks";

import type { Account } from "../domain/account";
import type { Session } from "../domain/session";
import type { AccountRepository } from "./account-repository";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";

/** What finding a browser's session needs. */
export interface SignedInSessionDependencies {
	readonly sessions: SessionRepository;
	readonly accounts: AccountRepository;
	readonly hasher: SecretHasher;
	readonly clock: Clock;
}

/**
 * The live session a browser's cookie secret belongs to, with its account, or nothing for an
 * unknown or expired session, or one whose account is gone.
 */
export async function signedInSession(
	sessionId: string,
	{ sessions, accounts, hasher, clock }: SignedInSessionDependencies,
): Promise<{ readonly session: Session; readonly account: Account } | undefined> {
	const session = await sessions.findByIdHash(await hasher.hashToken(sessionId));
	if (session === undefined || session.isExpired(clock.now())) {
		return undefined;
	}
	const account = await accounts.findById(session.accountId);
	return account === undefined ? undefined : { session, account };
}
