import type { EmailChallengeRepository } from "../application/email-challenge-repository";
import type { EmailAddress } from "../domain/email-address";
import type { EmailChallenge } from "../domain/email-challenge";

/** Email challenges kept in memory, for tests. They are immutable, so the instances are kept as given. */
export class InMemoryEmailChallengeRepository implements EmailChallengeRepository {
	#challenges: EmailChallenge[] = [];

	/** Every challenge stored, oldest first. */
	get all(): readonly EmailChallenge[] {
		return this.#challenges;
	}

	async save(challenge: EmailChallenge): Promise<void> {
		this.#challenges = [
			...this.#challenges.filter((stored) => stored.id !== challenge.id),
			challenge,
		];
		await Promise.resolve();
	}

	async deleteByEmail(email: EmailAddress): Promise<void> {
		this.#challenges = this.#challenges.filter((stored) => stored.email !== email);
		await Promise.resolve();
	}
}
