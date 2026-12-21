import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import { listShortLinksByAccount } from "../queries";

// How SQLite runs the list of an account's links: through an index that is already in the list's
// order, so a page reads only its own rows instead of sorting every link the account has.

describe("listShortLinksByAccount", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	it.each([
		["the first page", "", "", ""],
		["a later page", "", "0193a1b2-0000-7000-8000-000000000001", ""],
		["a search", "azoka", "", ""],
		["a list of codes", "", "", '["abc234","xyz789"]'],
	])(
		"lists %s in the index's order, with no sort of its own",
		async (_, search, after, codes) => {
			// The compiled statement takes its values in the order of its parameters: search, after,
			// codes, account_id, limit.
			const { results } = await local.binding
				.prepare(`EXPLAIN QUERY PLAN ${listShortLinksByAccount.sql}`)
				.bind(search, after, codes, "0193a1b2-0000-7000-8000-0000000000aa", 51)
				.all<{ detail: string }>();
			const details = results.map((row) => row.detail);

			expect(details).toContain(
				"SEARCH short_links USING INDEX short_links_account_id_id_idx (account_id=?)",
			);
			expect(details.join("\n")).not.toContain("TEMP B-TREE");
		},
	);
});
