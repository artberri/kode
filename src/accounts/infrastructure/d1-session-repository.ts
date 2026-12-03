import { eq, lte } from "drizzle-orm";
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
		return row === undefined
			? undefined
			: Session.restore({
					id: row.id,
					idHash: row.idHash,
					accountId: row.accountId,
					signedInAt: row.signedInAt,
					lastUsedAt: row.lastUsedAt,
					expiresAt: row.expiresAt,
				});
	}

	async delete(id: string): Promise<void> {
		await this.#db.delete(sessions).where(eq(sessions.id, id));
	}

	async deleteExpiredBy(instant: Date): Promise<number> {
		const result = await this.#db.delete(sessions).where(lte(sessions.expiresAt, instant));
		return result.meta.changes;
	}
}
