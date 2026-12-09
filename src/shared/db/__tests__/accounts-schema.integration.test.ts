import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "../__testing__";

// The accounts slice's tables in reylo/schema.sql, written and read with plain SQL on the binding.

const NOW = new Date("2026-12-01T10:00:00Z").getTime();

describe("the accounts tables", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	it("delete an account's sessions and challenges along with it, and leave other accounts'", async () => {
		const { binding } = local;
		await binding.batch([
			insertAccount("ane", "ane@kode.eus"),
			insertAccount("jon", "jon@kode.eus"),
			insertSession("ane", "a1"),
			insertSession("ane", "a2"),
			insertSession("jon", "j1"),
			insertChallenge("ane", "ane@kode.eus"),
			insertChallenge("jon", "jon@kode.eus"),
		]);

		await binding.prepare("delete from accounts where id = ?").bind("ane").run();

		expect(await column("select id_hash from sessions order by id_hash")).toEqual(["j1"]);
		expect(await column("select email from email_challenges order by email")).toEqual([
			"jon@kode.eus",
		]);
	});

	it.each(["sessions", "email_challenges"])(
		"find the %s the daily clean-up deletes through an index on expires_at, not a scan",
		async (table) => {
			const { results } = await local.binding
				.prepare(`EXPLAIN QUERY PLAN DELETE FROM ${table} WHERE expires_at <= ?`)
				.bind(NOW)
				.all<{ detail: string }>();

			expect(results.map((row) => row.detail)).toEqual([
				`SEARCH ${table} USING COVERING INDEX ${table}_expires_at_idx (expires_at<?)`,
			]);
		},
	);

	/** The first column of every row a query reads. */
	async function column(query: string): Promise<unknown[]> {
		const rows = await local.binding.prepare(query).raw();
		return rows.map(([value]) => value);
	}

	function insertAccount(id: string, email: string): D1PreparedStatement {
		return local.binding
			.prepare(
				"insert into accounts (id, email, terms_accepted_at, terms_version, created_at, updated_at) values (?, ?, ?, ?, ?, ?)",
			)
			.bind(id, email, NOW, "2026-12-08", NOW, NOW);
	}

	function insertSession(accountId: string, idHash: string): D1PreparedStatement {
		return local.binding
			.prepare(
				"insert into sessions (id, account_id, id_hash, signed_in_at, last_used_at, expires_at, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)",
			)
			.bind(idHash, accountId, idHash, NOW, NOW, NOW, NOW, NOW);
	}

	function insertChallenge(accountId: string, email: string): D1PreparedStatement {
		return local.binding
			.prepare(
				"insert into email_challenges (id, purpose, account_id, email, code_hmac, expires_at, created_at, updated_at) values (?, 'sign-in', ?, ?, 'hmac', ?, ?, ?)",
			)
			.bind(email, accountId, email, NOW, NOW, NOW);
	}
});
