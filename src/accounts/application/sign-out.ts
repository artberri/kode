import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";

/** What signing out answers: the same whether the session was still there or not. */
export interface SignOutResult {
	readonly status: "signed-out";
}

/**
 * Ends the browser's session, given its cookie's secret, and only that one: the account's other
 * sessions keep working.
 */
export class SignOut extends Command<string, SignOutResult> {
	protected readonly event = "accounts.sign_out";
	readonly #sessions: SessionRepository;
	readonly #hasher: SecretHasher;

	constructor(sessions: SessionRepository, hasher: SecretHasher, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#sessions = sessions;
		this.#hasher = hasher;
	}

	protected async handle(sessionId: string): Promise<SignOutResult> {
		const session = await this.#sessions.findByIdHash(await this.#hasher.hashToken(sessionId));
		if (session !== undefined) {
			await this.#sessions.delete(session.id);
		}
		return { status: "signed-out" };
	}
}
