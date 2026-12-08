import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { belongsTo, primaryId, timestamps } from "./columns";

// The accounts slice's tables (docs/decisions/0018-accounts-and-sign-in.md). None holds a secret as
// it was sent: a session keeps its cookie secret's SHA-256, a challenge its code's HMAC, and the
// request log an address's HMAC.

/** A person's account, known by one email address. */
export const accounts = sqliteTable("accounts", {
	id: primaryId(),
	/** Normalised by the slice's `parseEmailAddress`, so the unique index compares like with like. */
	email: text("email").notNull().unique(),
	/** When the account accepted the terms of use, on sign-up; null for an account made before. */
	termsAcceptedAt: integer("terms_accepted_at", { mode: "timestamp_ms" }),
	/** Which version of the terms it accepted: the slice's `TERMS_VERSION` at the time. */
	termsVersion: text("terms_version"),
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
 * A code sent to an address to prove who owns it. A completed challenge is deleted, so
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
		/** The version of the terms a sign-up accepted, for the account it creates; null otherwise. */
		termsVersion: text("terms_version"),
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

/**
 * One email sent from the sign-up or sign-in form, which the per-address limit counts. It belongs
 * to no account, since an address with none counts too, and holds no address, only its HMAC.
 */
export const emailRequests = sqliteTable(
	"email_requests",
	{
		id: primaryId(),
		/** The HMAC-SHA-256 of the normalised address, in hex. */
		addressHmac: text("address_hmac").notNull(),
		requestedAt: integer("requested_at", { mode: "timestamp_ms" }).notNull(),
		...timestamps(),
	},
	(table) => [
		// Each request counts an address's recent requests.
		index("email_requests_address_hmac_requested_at_idx").on(
			table.addressHmac,
			table.requestedAt,
		),
		// The daily clean-up deletes the day-old ones (docs/decisions/0024-jobs-worker.md).
		index("email_requests_requested_at_idx").on(table.requestedAt),
	],
);
