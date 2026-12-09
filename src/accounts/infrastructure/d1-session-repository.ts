import type { Clock, SaveResult } from "@/shared/building-blocks";

import type { SessionRepository } from "../application/session-repository";
import { Session } from "../domain/session";
import {
	deleteAccountSessionsExcept,
	deleteSession,
	deleteSessionsExpiredBy,
	findActiveSessionsByAccount,
	findSessionByIdHash,
	saveSession,
} from "./queries";

/** A `sessions` row as the queries read it. */
type SessionRow = findSessionByIdHash.Row;

/**
 * Sessions in D1's `sessions` table, which holds each cookie secret's hash, never the secret,
 * through the slice's Reylo queries (docs/decisions/0028-reylo-d1.md).
 */
export class D1SessionRepository implements SessionRepository {
	readonly #db: D1Database;
	readonly #clock: Clock;

	constructor(database: D1Database, clock: Clock) {
		this.#db = database;
		this.#clock = clock;
	}

	async save(session: Session): Promise<SaveResult> {
		const now = this.#clock.now().getTime();
		const result = await saveSession.try(this.#db, {
			id: session.id,
			account_id: session.accountId,
			id_hash: session.idHash,
			signed_in_at: session.signedInAt.getTime(),
			last_used_at: session.lastUsedAt.getTime(),
			expires_at: session.expiresAt.getTime(),
			created_at: now,
			updated_at: now,
		});
		if (result.error === undefined) {
			return { status: "saved" };
		}
		if (result.error.code === "SQLITE_CONSTRAINT_UNIQUE") {
			return { status: "conflict" };
		}
		throw new Error(`Saving a session failed: ${result.error.code}`, { cause: result.error });
	}

	async findByIdHash(idHash: string): Promise<Session | undefined> {
		const row = await findSessionByIdHash.run(this.#db, { id_hash: idHash });
		return row === null ? undefined : toSession(row);
	}

	async findActiveByAccount(accountId: string, now: Date): Promise<readonly Session[]> {
		const rows = await findActiveSessionsByAccount.run(this.#db, {
			account_id: accountId,
			now: now.getTime(),
		});
		return rows.map((row) => toSession(row));
	}

	async delete(id: string): Promise<void> {
		await deleteSession.run(this.#db, { id });
	}

	async deleteAllForAccountExcept(accountId: string, keepId: string): Promise<void> {
		await deleteAccountSessionsExcept.run(this.#db, { account_id: accountId, keep_id: keepId });
	}

	async deleteExpiredBy(instant: Date): Promise<number> {
		const deleted = await deleteSessionsExpiredBy.run(this.#db, { instant: instant.getTime() });
		return deleted.length;
	}
}

function toSession(row: SessionRow): Session {
	return Session.restore({
		id: row.id,
		idHash: row.id_hash,
		accountId: row.account_id,
		signedInAt: new Date(row.signed_in_at),
		lastUsedAt: new Date(row.last_used_at),
		expiresAt: new Date(row.expires_at),
	});
}
