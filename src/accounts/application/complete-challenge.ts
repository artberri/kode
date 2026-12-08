import type { Clock } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { normalizeChallengeCode } from "../domain/challenge-code";
import { type ChallengeFailure, type EmailChallenge, MAX_GUESSES } from "../domain/email-challenge";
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
 * purpose than the completion's, a sign-in whose account is gone, a sign-up that lost the race
 * for its address, a sign-up challenge that carries no terms version, and a re-authentication in another account's session or for an address the
 * account no longer has.
 */
export type CompleteFailure =
	| ChallengeFailure
	| "wrong-code"
	| "no-challenge"
	| "wrong-purpose"
	| "no-account"
	| "email-taken"
	| "no-terms"
	| "wrong-account";

/** Logs why a completion failed, and answers the failure every completion shares. */
export function failCompletion(
	reason: CompleteFailure,
	logger: Logger,
): { readonly status: "failed" } {
	logger.log({ event: "accounts.complete_challenge", outcome: "failed", reason });
	return { status: "failed" };
}

/** What checking a typed code needs. */
export interface GuessDependencies {
	readonly challenges: EmailChallengeRepository;
	readonly hasher: SecretHasher;
	readonly clock: Clock;
}

/**
 * Checks a typed code against a challenge: `undefined` when it is the right one, in time and within
 * the guesses, or else why not. The guess is counted before the code is compared, atomically, so
 * codes sent at the same instant can't all be compared against one count.
 */
export async function guessCode(
	challenge: EmailChallenge,
	code: string,
	{ challenges, hasher, clock }: GuessDependencies,
): Promise<CompleteFailure | undefined> {
	const failure = challenge.failure(clock.now());
	if (failure !== undefined) {
		return failure;
	}
	const guesses = await challenges.countGuess(challenge.id);
	if (guesses === undefined) {
		return "no-challenge";
	}
	if (guesses > MAX_GUESSES) {
		return "dead";
	}
	// The HMACs are compared, never the digits, so the stored value is all the check needs.
	return challenge.matchesCode(await hasher.hmacCode(normalizeChallengeCode(code)))
		? undefined
		: "wrong-code";
}
