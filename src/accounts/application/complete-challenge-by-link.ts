import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { AccountRepository } from "./account-repository";
import { type CompleteResult, failCompletion } from "./complete-challenge";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";
import { startSession } from "./start-session";

export interface CompleteByLinkInput {
	/** The token from the emailed link. */
	readonly token: string;
	/** The session the browser already holds, if any, which signing in ends. */
	readonly currentSessionId?: string | undefined;
}

/**
 * Completes a challenge with its emailed link, from any browser: signs up or in and starts a
 * session, or fails the same way whether the link was wrong, expired, used or dead.
 */
export class CompleteChallengeByLink extends Command<CompleteByLinkInput, CompleteResult> {
	protected readonly event = "accounts.complete_challenge_by_link";
	readonly #challenges: EmailChallengeRepository;
	readonly #accounts: AccountRepository;
	readonly #sessions: SessionRepository;
	readonly #hasher: SecretHasher;

	constructor(
		challenges: EmailChallengeRepository,
		accounts: AccountRepository,
		sessions: SessionRepository,
		hasher: SecretHasher,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#challenges = challenges;
		this.#accounts = accounts;
		this.#sessions = sessions;
		this.#hasher = hasher;
	}

	protected async handle({
		token,
		currentSessionId,
	}: CompleteByLinkInput): Promise<CompleteResult> {
		const challenge = await this.#challenges.findByTokenHash(
			await this.#hasher.hashToken(token),
		);
		if (challenge === undefined) {
			return failCompletion("no-challenge", this.logger);
		}
		const failure = challenge.failure(this.clock.now());
		if (failure !== undefined) {
			return failCompletion(failure, this.logger);
		}
		return await startSession(challenge, currentSessionId, {
			challenges: this.#challenges,
			accounts: this.#accounts,
			sessions: this.#sessions,
			hasher: this.#hasher,
			clock: this.clock,
			logger: this.logger,
		});
	}
}
