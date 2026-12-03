import type { Session } from "../domain/session";

/** Where sessions are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). */
export interface SessionRepository {
	/** Stores the session, replacing what was stored under its id. */
	save(session: Session): Promise<void>;
	/** The session whose cookie secret hashes to `idHash`. */
	findByIdHash(idHash: string): Promise<Session | undefined>;
	delete(id: string): Promise<void>;
}
