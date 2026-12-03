import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { CHALLENGE_KEPT_MS, CHALLENGE_LIFETIME_MS } from "../domain/email-challenge";
import type { EmailChallengeRepository } from "./email-challenge-repository";

/** What the clean-up answers: how many challenges it deleted, which its log line carries. */
export interface DeleteExpiredChallengesResult {
	readonly status: "deleted";
	readonly count: number;
}

/**
 * Deletes every challenge made more than a day ago, with the address it holds: the daily job's
 * half for challenges. A challenge's expiry is its creation plus its lifetime, so it deletes those
 * that expired by a day ago plus that lifetime.
 */
export class DeleteExpiredChallenges extends Command<void, DeleteExpiredChallengesResult> {
	protected readonly event = "accounts.delete_expired_challenges";
	readonly #challenges: EmailChallengeRepository;

	constructor(challenges: EmailChallengeRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#challenges = challenges;
	}

	protected async handle(): Promise<DeleteExpiredChallengesResult> {
		const madeBy = this.clock.now().getTime() - CHALLENGE_KEPT_MS;
		const count = await this.#challenges.deleteExpiredBy(
			new Date(madeBy + CHALLENGE_LIFETIME_MS),
		);
		return { status: "deleted", count };
	}
}
