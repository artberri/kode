import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { belongsTo, primaryId, timestamps } from "./columns";

// The accounts slice's tables (docs/decisions/0018-accounts-and-sign-in.md). None holds a secret as
// it was sent: a session keeps its cookie secret's SHA-256, a challenge its link token's SHA-256 and
// its code's HMAC.

/** A person's account, known by one email address. */
export const accounts = sqliteTable("accounts", {
	id: primaryId(),
	/** Normalised by the slice's `parseEmailAddress`, so the unique index compares like with like. */
	email: text("email").notNull().unique(),
	...timestamps(),
});

/** A browser signed in to an account. */
export const sessions = sqliteTable(
	"sessions",
	{
		id: primaryId(),
		accountId: belongsTo("account_id", () => accounts.id),
		/** The SHA-256 of the cookie's secret, in hex. */
		idHash: text("id_hash").notNull().unique(),
		signedInAt: integer("signed_in_at", { mode: "timestamp_ms" }).notNull(),
		lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }).notNull(),
		expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
		...timestamps(),
	},
	(table) => [
		// Deleting an account looks its sessions up by owner.
		index("sessions_account_id_idx").on(table.accountId),
		// The daily clean-up deletes the expired ones (docs/decisions/0024-jobs-worker.md).
		index("sessions_expires_at_idx").on(table.expiresAt),
	],
);

/**
 * A link and a code sent to an address to prove who owns it. A completed challenge is deleted, so
 * no column marks one used.
 */
export const emailChallenges = sqliteTable(
	"email_challenges",
	{
		id: primaryId(),
		/** One of the slice's `CHALLENGE_PURPOSES`, checked when the row is read back. */
		purpose: text("purpose").notNull(),
		// A sign-up's challenge has no account yet, so the owner is nullable, which `belongsTo` (always
		// NOT NULL) can't declare; deleting the account still deletes its challenges.
		accountId: text("account_id").references(() => accounts.id, { onDelete: "cascade" }),
		/** One live challenge per address: a new request deletes the earlier ones first. */
		email: text("email").notNull().unique(),
		/** The SHA-256 of the link's token, in hex. */
		tokenHash: text("token_hash").notNull().unique(),
		/** The HMAC-SHA-256 of the code, in hex. */
		codeHmac: text("code_hmac").notNull(),
		/** Codes typed so far, counted in one `UPDATE … RETURNING` so parallel guesses each get their own. */
		guesses: integer("guesses").notNull().default(0),
		expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
		...timestamps(),
	},
	(table) => [
		// Deleting an account looks its challenges up by owner.
		index("email_challenges_account_id_idx").on(table.accountId),
		// The daily clean-up deletes the day-old ones (docs/decisions/0024-jobs-worker.md).
		index("email_challenges_expires_at_idx").on(table.expiresAt),
	],
);
