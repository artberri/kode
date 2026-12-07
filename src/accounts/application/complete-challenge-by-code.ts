import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { AccountRepository } from "./account-repository";
import type { CodeGuessLimiter } from "./code-guess-limiter";
import { type CompleteResult, failCompletion, guessCode } from "./complete-challenge";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import { withinIpLimit } from "./ip-limit";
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
	/** The IP the code came from, when the platform says (`CF-Connecting-IP`). Never logged. */
	readonly ip?: string;
}

/**
 * Completes a challenge with its emailed code, only in the browser that asked for it: signs up or
 * in and starts a session, or fails the same way whether the code was wrong, expired, used or dead.
 * Every typed code counts against the challenge, and once it has had 5 it is dead. More than 20
 * codes a minute from one IP are refused before anything is looked up, and count against nothing.
 */
export class CompleteChallengeByCode extends Command<CompleteByCodeInput, CompleteResult> {
	protected readonly event = "accounts.complete_challenge_by_code";
	readonly #challenges: EmailChallengeRepository;
	readonly #accounts: AccountRepository;
	readonly #sessions: SessionRepository;
	readonly #hasher: SecretHasher;
	readonly #guessLimiter: CodeGuessLimiter;

	constructor(
		challenges: EmailChallengeRepository,
		accounts: AccountRepository,
		sessions: SessionRepository,
		hasher: SecretHasher,
		guessLimiter: CodeGuessLimiter,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#challenges = challenges;
		this.#accounts = accounts;
		this.#sessions = sessions;
		this.#hasher = hasher;
		this.#guessLimiter = guessLimiter;
	}

	protected async handle({
		challengeId,
		code,
		currentSessionId,
		ip,
	}: CompleteByCodeInput): Promise<CompleteResult> {
		if (!(await withinIpLimit(ip, this.#guessLimiter, "rate-limit-guesses", this.logger))) {
			return { status: "rate-limited" };
		}
		const challenge =
			challengeId === undefined ? undefined : await this.#challenges.findById(challengeId);
		if (challenge === undefined) {
			return failCompletion("no-challenge", this.logger);
		}
		const failure = await guessCode(challenge, code, {
			challenges: this.#challenges,
			hasher: this.#hasher,
			clock: this.clock,
		});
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
