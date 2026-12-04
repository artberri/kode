import { eq, lte, sql } from "drizzle-orm";
import { type DrizzleD1Database, drizzle } from "drizzle-orm/d1";

import type { SaveResult } from "@/shared/building-blocks";
import { excludedColumnsExcept } from "@/shared/db/excluded-columns";
import { emailChallenges } from "@/shared/db/schema";
import { isUniqueViolation } from "@/shared/db/unique-violation";

import type { EmailChallengeRepository } from "../application/email-challenge-repository";
import type { EmailAddress } from "../domain/email-address";
import {
	CHALLENGE_PURPOSES,
	type ChallengePurpose,
	EmailChallenge,
} from "../domain/email-challenge";
import { storedEmail } from "./stored-email";

/**
 * Email challenges in D1's `email_challenges` table, which holds the token's hash and the code's
 * HMAC, never either as sent, and one challenge per address.
 */
export class D1EmailChallengeRepository implements EmailChallengeRepository {
	readonly #db: DrizzleD1Database;

	constructor(database: D1Database) {
		this.#db = drizzle(database);
	}

	async save(challenge: EmailChallenge): Promise<SaveResult> {
		try {
			await this.#db
				.insert(emailChallenges)
				.values({
					id: challenge.id,
					purpose: challenge.purpose,
					accountId: challenge.accountId,
					email: challenge.email,
					tokenHash: challenge.tokenHash,
					codeHmac: challenge.codeHmac,
					guesses: challenge.guesses,
					expiresAt: challenge.expiresAt,
				})
				.onConflictDoUpdate({
					target: emailChallenges.id,
					set: excludedColumnsExcept(emailChallenges, ["id", "createdAt"]),
				});
		} catch (error) {
			if (isUniqueViolation(error)) {
				return { status: "conflict" };
			}
			throw error;
		}
		return { status: "saved" };
	}

	async findById(id: string): Promise<EmailChallenge | undefined> {
		const [row] = await this.#db
			.select()
			.from(emailChallenges)
			.where(eq(emailChallenges.id, id));
		return row === undefined ? undefined : toChallenge(row);
	}

	async findByTokenHash(tokenHash: string): Promise<EmailChallenge | undefined> {
		const [row] = await this.#db
			.select()
			.from(emailChallenges)
			.where(eq(emailChallenges.tokenHash, tokenHash));
		return row === undefined ? undefined : toChallenge(row);
	}

	async delete(id: string): Promise<void> {
		await this.#db.delete(emailChallenges).where(eq(emailChallenges.id, id));
	}

	/** One `UPDATE … RETURNING`, so codes typed at the same instant each get their own count. */
	async countGuess(id: string): Promise<number | undefined> {
		const [row] = await this.#db
			.update(emailChallenges)
			.set({ guesses: sql`${emailChallenges.guesses} + 1` })
			.where(eq(emailChallenges.id, id))
			.returning({ guesses: emailChallenges.guesses });
		return row?.guesses;
	}

	async deleteByEmail(email: EmailAddress): Promise<void> {
		await this.#db.delete(emailChallenges).where(eq(emailChallenges.email, email));
	}

	async deleteExpiredBy(instant: Date): Promise<number> {
		const result = await this.#db
			.delete(emailChallenges)
			.where(lte(emailChallenges.expiresAt, instant));
		return result.meta.changes;
	}
}

function toChallenge(row: typeof emailChallenges.$inferSelect): EmailChallenge {
	return EmailChallenge.restore({
		id: row.id,
		purpose: storedPurpose(row.purpose),
		email: storedEmail(row.email),
		accountId: row.accountId,
		tokenHash: row.tokenHash,
		codeHmac: row.codeHmac,
		guesses: row.guesses,
		expiresAt: row.expiresAt,
	});
}

/** A purpose read back from the database, where only the domain's purposes are written. */
function storedPurpose(value: string): ChallengePurpose {
	const purpose = CHALLENGE_PURPOSES.find((known) => known === value);
	if (purpose === undefined) {
		throw new Error(`A stored challenge has an unknown purpose: ${value}`);
	}
	return purpose;
}
