import type { Clock } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { AccountRepository } from "./account-repository";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";

export interface CurrentSessionDependencies {
	readonly sessions: SessionRepository;
	readonly accounts: AccountRepository;
	readonly clock: Clock;
	readonly hasher: SecretHasher;
	readonly logger: Logger;
}

/** Who a browser is signed in as. */
export interface CurrentSession {
	readonly accountId: string;
	readonly email: string;
	/** When the session signed in, so a sensitive action can ask for a recent sign-in. */
	readonly signedInAt: Date;
}

/**
 * Reads who the browser's session is signed in as, renewing it as it is used, or gives nothing for
 * an unknown or expired session, or one whose account is gone. A query, so it logs nothing, except
 * a session it finds expired.
 */
export async function currentSession(
	sessionId: string,
	{ sessions, accounts, clock, hasher, logger }: CurrentSessionDependencies,
): Promise<CurrentSession | undefined> {
	const session = await sessions.findByIdHash(await hasher.hashToken(sessionId));
	if (session === undefined) {
		return undefined;
	}
	const now = clock.now();
	if (session.isExpired(now)) {
		logger.log({ event: "accounts.current_session", outcome: "expired" });
		return undefined;
	}
	const account = await accounts.findById(session.accountId);
	if (account === undefined) {
		return undefined;
	}
	if (session.isDueForRenewal(now)) {
		await sessions.save(session.renew(now));
	}
	return { accountId: account.id, email: account.email, signedInAt: session.signedInAt };
}
