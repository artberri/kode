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

export interface CompleteEmailChangeInput {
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
 * What completing the change answers. Every failure is the same `failed`, so the page says nothing
 * about why; the log line does.
 */
export type CompleteEmailChangeResult =
	| { readonly status: "changed" }
	| { readonly status: "failed" }
	| { readonly status: "signed-out" }
	| { readonly status: "rate-limited" };

/**
 * Completes an email change with the code sent to the new address, in the session that asked for
 * it: the account is known by the new address from then on, and every other session of it ends, so
 * a stolen one goes with the old address. It fails, changing nothing, when the new address got an
 * account in between. A code counts against its challenge as on the sign-in page, under the same
 * limit per IP.
 */
export class CompleteEmailChange extends Command<
	CompleteEmailChangeInput,
	CompleteEmailChangeResult
> {
	protected readonly event = "accounts.complete_email_change";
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
	}: CompleteEmailChangeInput): Promise<CompleteEmailChangeResult> {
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
		if (challenge.purpose !== "email-change") {
			return failCompletion("wrong-purpose", this.logger);
		}
		// Before any guess is counted, so another account's session can't use up this one's code.
		if (challenge.accountId !== account.id) {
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
		// The database's unique index decides a race for the address with a sign-up.
		if (
			(await this.#accounts.save(account.changeEmail(challenge.email))).status === "conflict"
		) {
			return failCompletion("email-taken", this.logger);
		}
		await this.#sessions.deleteAllForAccountExcept(account.id, session.id);
		return { status: "changed" };
	}
}
