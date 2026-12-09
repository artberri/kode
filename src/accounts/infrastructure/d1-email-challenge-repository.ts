import type { Clock, SaveResult } from "@/shared/building-blocks";

import type { EmailChallengeRepository } from "../application/email-challenge-repository";
import type { EmailAddress } from "../domain/email-address";
import {
	CHALLENGE_PURPOSES,
	type ChallengePurpose,
	EmailChallenge,
} from "../domain/email-challenge";
import {
	countEmailChallengeGuess,
	deleteEmailChallenge,
	deleteEmailChallengesByEmail,
	deleteEmailChallengesExpiredBy,
	findEmailChallengeById,
	saveEmailChallenge,
} from "./queries";
import { storedEmail } from "./stored-email";

/** An `email_challenges` row as the queries read it. */
type EmailChallengeRow = findEmailChallengeById.Row;

/**
 * Email challenges in D1's `email_challenges` table, which holds the code's HMAC, never the code
 * as sent, and one challenge per address, through the slice's Reylo queries
 * (docs/decisions/0028-reylo-d1.md).
 */
export class D1EmailChallengeRepository implements EmailChallengeRepository {
	readonly #db: D1Database;
	readonly #clock: Clock;

	constructor(database: D1Database, clock: Clock) {
		this.#db = database;
		this.#clock = clock;
	}

	async save(challenge: EmailChallenge): Promise<SaveResult> {
		const now = this.#clock.now().getTime();
		const result = await saveEmailChallenge.try(this.#db, {
			id: challenge.id,
			purpose: challenge.purpose,
			account_id: challenge.accountId,
			email: challenge.email,
			terms_version: challenge.termsVersion,
			code_hmac: challenge.codeHmac,
			guesses: challenge.guesses,
			expires_at: challenge.expiresAt.getTime(),
			created_at: now,
			updated_at: now,
		});
		if (result.error === undefined) {
			return { status: "saved" };
		}
		if (result.error.code === "SQLITE_CONSTRAINT_UNIQUE") {
			return { status: "conflict" };
		}
		throw new Error(`Saving an email challenge failed: ${result.error.code}`, {
			cause: result.error,
		});
	}

	async findById(id: string): Promise<EmailChallenge | undefined> {
		const row = await findEmailChallengeById.run(this.#db, { id });
		return row === null ? undefined : toChallenge(row);
	}

	async delete(id: string): Promise<void> {
		await deleteEmailChallenge.run(this.#db, { id });
	}

	/** One `UPDATE … RETURNING`, so codes typed at the same instant each get their own count. */
	async countGuess(id: string): Promise<number | undefined> {
		const row = await countEmailChallengeGuess.run(this.#db, {
			id,
			updated_at: this.#clock.now().getTime(),
		});
		return row?.guesses;
	}

	async deleteByEmail(email: EmailAddress): Promise<void> {
		await deleteEmailChallengesByEmail.run(this.#db, { email });
	}

	async deleteExpiredBy(instant: Date): Promise<number> {
		const deleted = await deleteEmailChallengesExpiredBy.run(this.#db, {
			instant: instant.getTime(),
		});
		return deleted.length;
	}
}

function toChallenge(row: EmailChallengeRow): EmailChallenge {
	return EmailChallenge.restore({
		id: row.id,
		purpose: storedPurpose(row.purpose),
		email: storedEmail(row.email),
		accountId: row.account_id,
		termsVersion: row.terms_version,
		codeHmac: row.code_hmac,
		guesses: row.guesses,
		expiresAt: new Date(row.expires_at),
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
