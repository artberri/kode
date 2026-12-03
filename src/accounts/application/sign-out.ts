import type { Clock } from "@/shared/building-blocks";
import { type Logger, runCommand } from "@/shared/observability";

import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";

export interface SignOutDependencies {
	readonly sessions: SessionRepository;
	readonly clock: Clock;
	readonly hasher: SecretHasher;
	readonly logger: Logger;
}

/** What signing out answers: the same whether the session was still there or not. */
export interface SignOutResult {
	readonly status: "signed-out";
}

/** Ends the browser's session, and only that one: the account's other sessions keep working. */
export async function signOut(
	sessionId: string,
	{ sessions, clock, hasher, logger }: SignOutDependencies,
): Promise<SignOutResult> {
	return await runCommand(
		"accounts.sign_out",
		async (): Promise<SignOutResult> => {
			const session = await sessions.findByIdHash(await hasher.hashToken(sessionId));
			if (session !== undefined) {
				await sessions.delete(session.id);
			}
			return { status: "signed-out" };
		},
		{ logger, now: () => clock.now().getTime() },
	);
}
