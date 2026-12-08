import type { SaveResult } from "@/shared/building-blocks";

import type { SessionRepository } from "../../application/session-repository";
import type { Session } from "../../domain/session";
import type { OwnedByAccount } from "./in-memory-account-repository";

/** Sessions kept in memory, for tests. They are immutable, so the instances are kept as given. */
export class InMemorySessionRepository implements SessionRepository, OwnedByAccount {
	#sessions: Session[] = [];

	/** Every session stored, oldest first. */
	get all(): readonly Session[] {
		return this.#sessions;
	}

	/** Refuses a session whose hash another holds, as the database's unique index does. */
	async save(session: Session): Promise<SaveResult> {
		if (
			this.#sessions.some(
				(stored) => stored.id !== session.id && stored.idHash === session.idHash,
			)
		) {
			return await Promise.resolve({ status: "conflict" });
		}
		this.#sessions = [...this.#sessions.filter((stored) => stored.id !== session.id), session];
		return await Promise.resolve({ status: "saved" });
	}

	async findByIdHash(idHash: string): Promise<Session | undefined> {
		return await Promise.resolve(this.#sessions.find((stored) => stored.idHash === idHash));
	}

	async findActiveByAccount(accountId: string, now: Date): Promise<readonly Session[]> {
		return await Promise.resolve(
			this.#sessions
				.filter((stored) => stored.accountId === accountId && !stored.isExpired(now))
				.toSorted((a, b) => a.signedInAt.getTime() - b.signedInAt.getTime()),
		);
	}

	async delete(id: string): Promise<void> {
		this.#sessions = this.#sessions.filter((stored) => stored.id !== id);
		await Promise.resolve();
	}

	async deleteAllForAccountExcept(accountId: string, keepId: string): Promise<void> {
		this.#sessions = this.#sessions.filter(
			(stored) => stored.accountId !== accountId || stored.id === keepId,
		);
		await Promise.resolve();
	}

	/** Deletes the account's sessions, as deleting the account does in D1. */
	deleteAllOf(accountId: string): void {
		this.#sessions = this.#sessions.filter((stored) => stored.accountId !== accountId);
	}

	async deleteExpiredBy(instant: Date): Promise<number> {
		const kept = this.#sessions.filter((stored) => !stored.isExpired(instant));
		const deleted = this.#sessions.length - kept.length;
		this.#sessions = kept;
		return await Promise.resolve(deleted);
	}
}
