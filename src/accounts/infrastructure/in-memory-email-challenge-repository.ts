import type { EmailChallengeRepository } from "../application/email-challenge-repository";
import type { EmailAddress } from "../domain/email-address";
import type { EmailChallenge, EmailChallengeSnapshot } from "../domain/email-challenge";

/** Email challenges kept in memory as snapshots, the way a database keeps rows, for tests. */
export class InMemoryEmailChallengeRepository implements EmailChallengeRepository {
	#rows: EmailChallengeSnapshot[] = [];

	/** What is stored, oldest first: what a test reads to see that nothing secret is kept. */
	get rows(): readonly EmailChallengeSnapshot[] {
		return this.#rows;
	}

	async save(challenge: EmailChallenge): Promise<void> {
		const row = challenge.toSnapshot();
		this.#rows = [...this.#rows.filter((stored) => stored.id !== row.id), row];
		await Promise.resolve();
	}

	async deleteByEmail(email: EmailAddress): Promise<void> {
		this.#rows = this.#rows.filter((stored) => stored.email !== email);
		await Promise.resolve();
	}
}
