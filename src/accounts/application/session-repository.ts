import { Repository } from "@/shared/building-blocks";

import type { Session } from "../domain/session";

/** Where sessions are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). */
export abstract class SessionRepository extends Repository<Session> {
	/** The session whose cookie secret hashes to `idHash`. */
	abstract findByIdHash(idHash: string): Promise<Session | undefined>;
	/** The account's sessions still live at `now`, the earliest signed in first. */
	abstract findActiveByAccount(accountId: string, now: Date): Promise<readonly Session[]>;
	abstract delete(id: string): Promise<void>;
	/** Deletes every session of the account but the one whose id is `keepId`, ending them. */
	abstract deleteAllForAccountExcept(accountId: string, keepId: string): Promise<void>;
	/** Deletes every session that expired at or before `instant`, and answers how many it deleted. */
	abstract deleteExpiredBy(instant: Date): Promise<number>;
}
