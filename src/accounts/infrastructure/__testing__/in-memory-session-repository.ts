import type { SaveResult } from "@/shared/building-blocks";

import type { SessionRepository } from "../../application/session-repository";
import type { Session } from "../../domain/session";

/** Sessions kept in memory, for tests. They are immutable, so the instances are kept as given. */
export class InMemorySessionRepository implements SessionRepository {
	#sessions: Session[] = [];

	/** Every session stored, oldest first. */
	get all(): readonly Session[] {
		return this.#sessions;
	}

	async save(session: Session): Promise<SaveResult> {
		this.#sessions = [...this.#sessions.filter((stored) => stored.id !== session.id), session];
		return await Promise.resolve({ status: "saved" });
	}

	async findByIdHash(idHash: string): Promise<Session | undefined> {
		return await Promise.resolve(this.#sessions.find((stored) => stored.idHash === idHash));
	}

	async delete(id: string): Promise<void> {
		this.#sessions = this.#sessions.filter((stored) => stored.id !== id);
		await Promise.resolve();
	}
}
