import type { EmailChallengeStore } from "../application/email-challenge-store";
import type { EmailAddress } from "../domain/email-address";
import type { EmailChallenge } from "../domain/email-challenge";

/** Email challenges kept in memory, for tests. */
export class InMemoryEmailChallengeStore implements EmailChallengeStore {
	#challenges: EmailChallenge[] = [];

	/** Every challenge stored, oldest first, as the store holds it. */
	get all(): readonly EmailChallenge[] {
		return this.#challenges;
	}

	async add(challenge: EmailChallenge): Promise<void> {
		await this.voidAllFor(challenge.email);
		this.#challenges.push(challenge);
	}

	async voidAllFor(email: EmailAddress): Promise<void> {
		this.#challenges = this.#challenges.filter((challenge) => challenge.email !== email);
		await Promise.resolve();
	}
}
