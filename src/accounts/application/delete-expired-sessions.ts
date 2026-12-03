import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { SessionRepository } from "./session-repository";

/** What the clean-up answers: how many sessions it deleted, which its log line carries. */
export interface DeleteExpiredSessionsResult {
	readonly status: "deleted";
	readonly count: number;
}

/** Deletes every session past its expiry: the daily job's half for sessions. Live ones stay. */
export class DeleteExpiredSessions extends Command<void, DeleteExpiredSessionsResult> {
	protected readonly event = "accounts.delete_expired_sessions";
	readonly #sessions: SessionRepository;

	constructor(sessions: SessionRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#sessions = sessions;
	}

	protected async handle(): Promise<DeleteExpiredSessionsResult> {
		const count = await this.#sessions.deleteExpiredBy(this.clock.now());
		return { status: "deleted", count };
	}
}
