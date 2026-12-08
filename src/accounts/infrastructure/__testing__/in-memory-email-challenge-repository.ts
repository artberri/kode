import type { SaveResult } from "@/shared/building-blocks";

import type { EmailChallengeRepository } from "../../application/email-challenge-repository";
import type { EmailAddress } from "../../domain/email-address";
import type { EmailChallenge } from "../../domain/email-challenge";
import type { OwnedByAccount } from "./in-memory-account-repository";

/** Email challenges kept in memory, for tests. They are immutable, so the instances are kept as given. */
export class InMemoryEmailChallengeRepository implements EmailChallengeRepository, OwnedByAccount {
	#challenges: EmailChallenge[] = [];
	#beforeNextSave: (() => Promise<unknown>) | undefined;

	/** Every challenge stored, oldest first. */
	get all(): readonly EmailChallenge[] {
		return this.#challenges;
	}

	/** Refuses a challenge whose address another holds, as the database's unique index does. */
	async save(challenge: EmailChallenge): Promise<SaveResult> {
		const action = this.#beforeNextSave;
		this.#beforeNextSave = undefined;
		await action?.();
		const clash = this.#challenges.some(
			(stored) => stored.id !== challenge.id && stored.email === challenge.email,
		);
		if (clash) {
			return await Promise.resolve({ status: "conflict" });
		}
		this.#challenges = [
			...this.#challenges.filter((stored) => stored.id !== challenge.id),
			challenge,
		];
		return await Promise.resolve({ status: "saved" });
	}

	/**
	 * Runs `action` just before the next save, as another request finishing in between would: the
	 * way a test makes two requests for one address race.
	 */
	beforeNextSave(action: () => Promise<unknown>): void {
		this.#beforeNextSave = action;
	}

	async findById(id: string): Promise<EmailChallenge | undefined> {
		return await Promise.resolve(this.#challenges.find((stored) => stored.id === id));
	}

	async delete(id: string): Promise<void> {
		this.#challenges = this.#challenges.filter((stored) => stored.id !== id);
		await Promise.resolve();
	}

	/** Reads and writes with no `await` in between, so it is atomic, as the database's update is. */
	async countGuess(id: string): Promise<number | undefined> {
		const counted = this.#challenges.find((stored) => stored.id === id)?.withGuess();
		if (counted !== undefined) {
			this.#challenges = this.#challenges.map((stored) =>
				stored.id === id ? counted : stored,
			);
		}
		return await Promise.resolve(counted?.guesses);
	}

	async deleteByEmail(email: EmailAddress): Promise<void> {
		this.#challenges = this.#challenges.filter((stored) => stored.email !== email);
		await Promise.resolve();
	}

	/** Deletes the account's challenges, as deleting the account does in D1. */
	deleteAllOf(accountId: string): void {
		this.#challenges = this.#challenges.filter((stored) => stored.accountId !== accountId);
	}

	async deleteExpiredBy(instant: Date): Promise<number> {
		const kept = this.#challenges.filter(
			(stored) => stored.expiresAt.getTime() > instant.getTime(),
		);
		const deleted = this.#challenges.length - kept.length;
		this.#challenges = kept;
		return await Promise.resolve(deleted);
	}
}
