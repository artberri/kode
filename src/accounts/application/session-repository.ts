import type { Repository } from "@/shared/building-blocks";

import type { Session } from "../domain/session";

/** Where sessions are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md). */
export interface SessionRepository extends Repository<Session> {
	/** The session whose cookie secret hashes to `idHash`. */
	findByIdHash(idHash: string): Promise<Session | undefined>;
	delete(id: string): Promise<void>;
}
