import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { normalizeChallengeCode } from "../domain/challenge-code";
import { MAX_GUESSES } from "../domain/email-challenge";
import type { AccountRepository } from "./account-repository";
import { type CompleteResult, failCompletion } from "./complete-challenge";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";
import { startSession } from "./start-session";

export interface CompleteByCodeInput {
	/** The challenge id the browser that asked holds in its cookie, if it holds one. */
	readonly challengeId: string | undefined;
	/** The code as it was typed. */
	readonly code: string;
	/** The session the browser already holds, if any, which signing in ends. */
	readonly currentSessionId?: string | undefined;
}

/**
 * Completes a challenge with its emailed code, only in the browser that asked for it: signs up or
 * in and starts a session, or fails the same way whether the code was wrong, expired, used or dead.
 * Every typed code counts against the challenge, and once it has had 5 it is dead.
 */
export class CompleteChallengeByCode extends Command<CompleteByCodeInput, CompleteResult> {
	protected readonly event = "accounts.complete_challenge_by_code";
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
		challengeId,
		code,
		currentSessionId,
	}: CompleteByCodeInput): Promise<CompleteResult> {
		const challenge =
			challengeId === undefined ? undefined : await this.#challenges.findById(challengeId);
		if (challenge === undefined) {
			return failCompletion("no-challenge", this.logger);
		}
		const failure = challenge.failure(this.clock.now());
		if (failure !== undefined) {
			return failCompletion(failure, this.logger);
		}
		// The guess is counted before the code is compared, atomically, so codes sent at the same
		// instant can't all be compared against one count.
		const guesses = await this.#challenges.countGuess(challenge.id);
		if (guesses === undefined) {
			return failCompletion("no-challenge", this.logger);
		}
		if (guesses > MAX_GUESSES) {
			return failCompletion("dead", this.logger);
		}
		// The HMACs are compared, never the digits, so the stored value is all the check needs.
		if (!challenge.matchesCode(await this.#hasher.hmacCode(normalizeChallengeCode(code)))) {
			return failCompletion("wrong-code", this.logger);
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
