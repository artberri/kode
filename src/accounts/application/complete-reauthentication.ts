import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { AccountRepository } from "./account-repository";
import type { CodeGuessLimiter } from "./code-guess-limiter";
import { failCompletion, guessCode } from "./complete-challenge";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import { withinIpLimit } from "./ip-limit";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";
import { signedInSession } from "./signed-in-session";

export interface CompleteReauthenticationInput {
	/** The secret the browser's session cookie holds. Never logged. */
	readonly sessionId: string;
	/** The challenge id the browser that asked holds in its cookie, if it holds one. */
	readonly challengeId: string | undefined;
	/** The code as it was typed. */
	readonly code: string;
	/** The IP the code came from, when the platform says (`CF-Connecting-IP`). Never logged. */
	readonly ip?: string;
}

/**
 * What completing the check answers. Every failure is the same `failed`, so the page says nothing
 * about why; the log line does.
 */
export type CompleteReauthenticationResult =
	| { readonly status: "passed" }
	| { readonly status: "failed" }
	| { readonly status: "signed-out" }
	| { readonly status: "rate-limited" };

/**
 * Completes the re-authentication check with the code sent to the account's address, in the
 * session that asked for it: uses the challenge up and counts the session as signed in now, so the
 * sensitive action that asked goes ahead, and so does any other for the next 10 minutes. A code
 * counts against its challenge as on the sign-in page, under the same limit per IP.
 */
export class CompleteReauthentication extends Command<
	CompleteReauthenticationInput,
	CompleteReauthenticationResult
> {
	protected readonly event = "accounts.complete_reauthentication";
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
		sessionId,
		challengeId,
		code,
		ip,
	}: CompleteReauthenticationInput): Promise<CompleteReauthenticationResult> {
		if (!(await withinIpLimit(ip, this.#guessLimiter, "rate-limit-guesses", this.logger))) {
			return { status: "rate-limited" };
		}
		const signedIn = await signedInSession(sessionId, {
			sessions: this.#sessions,
			accounts: this.#accounts,
			hasher: this.#hasher,
			clock: this.clock,
		});
		if (signedIn === undefined) {
			return { status: "signed-out" };
		}
		const { session, account } = signedIn;
		const challenge =
			challengeId === undefined ? undefined : await this.#challenges.findById(challengeId);
		if (challenge === undefined) {
			return failCompletion("no-challenge", this.logger);
		}
		if (challenge.purpose !== "reauthentication") {
			return failCompletion("wrong-purpose", this.logger);
		}
		// Before any guess is counted, so another account's session can't use up this one's code.
		if (challenge.accountId !== account.id || challenge.email !== account.email) {
			return failCompletion("wrong-account", this.logger);
		}
		const failure = await guessCode(challenge, code, {
			challenges: this.#challenges,
			hasher: this.#hasher,
			clock: this.clock,
		});
		if (failure !== undefined) {
			return failCompletion(failure, this.logger);
		}
		await this.#challenges.delete(challenge.id);
		await this.#sessions.save(session.markSignedIn(this.clock.now()));
		return { status: "passed" };
	}
}
