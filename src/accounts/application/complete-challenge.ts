import type { Clock } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { ChallengeFailure } from "../domain/email-challenge";
import type { AccountRepository } from "./account-repository";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";

// What completing a challenge answers and how it fails, and the ports finishing one takes.

/** The ports finishing a completed challenge needs, which each completion passes from its own. */
export interface CompleteDependencies {
	readonly challenges: EmailChallengeRepository;
	readonly accounts: AccountRepository;
	readonly sessions: SessionRepository;
	readonly hasher: SecretHasher;
	readonly clock: Clock;
	readonly logger: Logger;
}

/**
 * What completing a challenge answers. Every failure is the same `failed`, so the page says nothing
 * about why; the log line does (docs/decisions/0018-accounts-and-sign-in.md). `rate-limited` is
 * the per-IP limit, which says nothing about the challenge either.
 */
export type CompleteResult =
	| {
			readonly status: "signed-in";
			/** The secret for the browser's cookie: the store holds only its hash. */
			readonly sessionId: string;
			readonly accountId: string;
	  }
	| { readonly status: "failed" }
	| { readonly status: "rate-limited" };

/**
 * Why a completion failed, for the log: the challenge's own failures, a code that doesn't match, no
 * challenge (a completed one is deleted, so using it again lands here), a challenge for another
 * purpose than signing up or in, a sign-in whose account is gone, and a sign-up that lost the race
 * for its address.
 */
export type CompleteFailure =
	| ChallengeFailure
	| "wrong-code"
	| "no-challenge"
	| "wrong-purpose"
	| "no-account"
	| "email-taken";

/** Logs why a completion failed, and answers the failure every completion shares. */
export function failCompletion(reason: CompleteFailure, logger: Logger): CompleteResult {
	logger.log({ event: "accounts.complete_challenge", outcome: "failed", reason });
	return { status: "failed" };
}
