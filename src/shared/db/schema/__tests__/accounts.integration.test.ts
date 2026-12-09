import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import { accounts, emailChallenges, sessions } from "../accounts";

const NOW = new Date("2026-12-01T10:00:00Z");

describe("the accounts tables", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	it("delete an account's sessions and challenges along with it, and leave other accounts'", async () => {
		const ane = await insertAccount("ane@kode.eus");
		const jon = await insertAccount("jon@kode.eus");
		await local.db
			.insert(sessions)
			.values([session(ane, "a1"), session(ane, "a2"), session(jon, "j1")]);
		await local.db
			.insert(emailChallenges)
			.values([challenge(ane, "ane@kode.eus"), challenge(jon, "jon@kode.eus")]);

		await local.db.delete(accounts).where(eq(accounts.id, ane));

		expect(await local.db.select({ idHash: sessions.idHash }).from(sessions)).toEqual([
			{ idHash: "j1" },
		]);
		expect(
			await local.db.select({ email: emailChallenges.email }).from(emailChallenges),
		).toEqual([{ email: "jon@kode.eus" }]);
	});

	it.each(["sessions", "email_challenges"])(
		"find the %s the daily clean-up deletes through an index on expires_at, not a scan",
		async (table) => {
			const { results } = await local.binding
				.prepare(`EXPLAIN QUERY PLAN DELETE FROM ${table} WHERE expires_at <= ?`)
				.bind(NOW.getTime())
				.all<{ detail: string }>();

			expect(results.map((row) => row.detail)).toEqual([
				`SEARCH ${table} USING COVERING INDEX ${table}_expires_at_idx (expires_at<?)`,
			]);
		},
	);

	/** Inserts an account for an address, and gives its id. */
	async function insertAccount(email: string): Promise<string> {
		const [row] = await local.db
			.insert(accounts)
			.values({ email, termsAcceptedAt: NOW, termsVersion: "2026-12-08" })
			.returning({ id: accounts.id });
		if (row === undefined) {
			throw new Error("the insert returned no row");
		}
		return row.id;
	}
});

function session(accountId: string, idHash: string): typeof sessions.$inferInsert {
	return { accountId, idHash, signedInAt: NOW, lastUsedAt: NOW, expiresAt: NOW };
}

function challenge(accountId: string, email: string): typeof emailChallenges.$inferInsert {
	return { purpose: "sign-in", accountId, email, codeHmac: "hmac", expiresAt: NOW };
}
