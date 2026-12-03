import { runCommand } from "@/shared/observability";

import {
	type CompleteDependencies,
	type CompleteResult,
	failCompletion,
} from "./complete-challenge";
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
export async function completeChallengeByLink(
	{ token, currentSessionId }: CompleteByLinkInput,
	dependencies: CompleteDependencies,
): Promise<CompleteResult> {
	const { challenges, clock, hasher, logger } = dependencies;
	return await runCommand(
		"accounts.complete_challenge_by_link",
		async (): Promise<CompleteResult> => {
			const challenge = await challenges.findByTokenHash(await hasher.hashToken(token));
			if (challenge === undefined) {
				return failCompletion("no-challenge", logger);
			}
			const failure = challenge.failure(clock.now());
			if (failure !== undefined) {
				return failCompletion(failure, logger);
			}
			return await startSession(challenge, currentSessionId, dependencies);
		},
		{ logger, now: () => clock.now().getTime() },
	);
}
