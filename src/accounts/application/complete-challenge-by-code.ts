import { runCommand } from "@/shared/observability";

import { normalizeChallengeCode } from "../domain/challenge-code";
import {
	type CompleteDependencies,
	type CompleteResult,
	failCompletion,
} from "./complete-challenge";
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
 * A wrong code counts against the challenge, and the fifth kills it.
 */
export async function completeChallengeByCode(
	{ challengeId, code, currentSessionId }: CompleteByCodeInput,
	dependencies: CompleteDependencies,
): Promise<CompleteResult> {
	const { challenges, clock, hasher, logger } = dependencies;
	return await runCommand(
		"accounts.complete_challenge_by_code",
		async (): Promise<CompleteResult> => {
			const challenge =
				challengeId === undefined ? undefined : await challenges.findById(challengeId);
			if (challenge === undefined) {
				return failCompletion("no-challenge", logger);
			}
			const failure = challenge.failure(clock.now());
			if (failure !== undefined) {
				return failCompletion(failure, logger);
			}
			// The HMACs are compared, never the digits, so the stored value is all the check needs.
			if (!challenge.matchesCode(await hasher.hmacCode(normalizeChallengeCode(code)))) {
				await challenges.save(challenge.withWrongGuess());
				return failCompletion("wrong-code", logger);
			}
			return await startSession(challenge, currentSessionId, dependencies);
		},
		{ logger, now: () => clock.now().getTime() },
	);
}
