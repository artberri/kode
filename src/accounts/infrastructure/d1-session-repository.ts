import { and, asc, eq, gt, lte, ne } from "drizzle-orm";
import { type DrizzleD1Database, drizzle } from "drizzle-orm/d1";

import type { SaveResult } from "@/shared/building-blocks";
import { excludedColumnsExcept } from "@/shared/db/excluded-columns";
import { sessions } from "@/shared/db/schema";
import { isUniqueViolation } from "@/shared/db/unique-violation";

import type { SessionRepository } from "../application/session-repository";
import { Session } from "../domain/session";

/** Sessions in D1's `sessions` table, which holds each cookie secret's hash, never the secret. */
export class D1SessionRepository implements SessionRepository {
	readonly #db: DrizzleD1Database;

	constructor(database: D1Database) {
		this.#db = drizzle(database);
	}

	async save(session: Session): Promise<SaveResult> {
		try {
			await this.#db
				.insert(sessions)
				.values({
					id: session.id,
					accountId: session.accountId,
					idHash: session.idHash,
					signedInAt: session.signedInAt,
					lastUsedAt: session.lastUsedAt,
					expiresAt: session.expiresAt,
				})
				.onConflictDoUpdate({
					target: sessions.id,
					set: excludedColumnsExcept(sessions, ["id", "createdAt"]),
				});
		} catch (error) {
			if (isUniqueViolation(error)) {
				return { status: "conflict" };
			}
			throw error;
		}
		return { status: "saved" };
	}

	async findByIdHash(idHash: string): Promise<Session | undefined> {
		const [row] = await this.#db.select().from(sessions).where(eq(sessions.idHash, idHash));
		return row === undefined ? undefined : toSession(row);
	}

	async findActiveByAccount(accountId: string, now: Date): Promise<readonly Session[]> {
		const rows = await this.#db
			.select()
			.from(sessions)
			.where(and(eq(sessions.accountId, accountId), gt(sessions.expiresAt, now)))
			.orderBy(asc(sessions.signedInAt), asc(sessions.id));
		return rows.map((row) => toSession(row));
	}

	async delete(id: string): Promise<void> {
		await this.#db.delete(sessions).where(eq(sessions.id, id));
	}

	async deleteAllForAccountExcept(accountId: string, keepId: string): Promise<void> {
		await this.#db
			.delete(sessions)
			.where(and(eq(sessions.accountId, accountId), ne(sessions.id, keepId)));
	}

	async deleteExpiredBy(instant: Date): Promise<number> {
		const result = await this.#db.delete(sessions).where(lte(sessions.expiresAt, instant));
		return result.meta.changes;
	}
}

function toSession(row: typeof sessions.$inferSelect): Session {
	return Session.restore({
		id: row.id,
		idHash: row.idHash,
		accountId: row.accountId,
		signedInAt: row.signedInAt,
		lastUsedAt: row.lastUsedAt,
		expiresAt: row.expiresAt,
	});
}
