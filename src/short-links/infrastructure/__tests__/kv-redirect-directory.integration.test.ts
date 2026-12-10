import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { shortLinkCode } from "../__testing__/fixtures";
import { startLocalKv } from "../__testing__/redirect-directory-backends";
import { KvRedirectDirectory } from "../kv-redirect-directory";

// The value the redirect Worker reads: its shape is a contract with that Worker
// (docs/decisions/0030-short-link-codes.md), so it is checked as KV holds it.

describe("KvRedirectDirectory", () => {
	let local: Awaited<ReturnType<typeof startLocalKv>>;

	beforeAll(async () => {
		local = await startLocalKv();
	});

	afterAll(async () => {
		await local.dispose();
	});

	it("keeps an entry under its code as JSON, with the version of its shape first", async () => {
		await new KvRedirectDirectory(local.binding).put(shortLinkCode("abc234"), {
			destination: "https://example.com/?utm_source=newsletter",
			status: "paused",
			shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
		});

		expect(await local.binding.get("abc234")).toBe(
			'{"v":1,"destination":"https://example.com/?utm_source=newsletter","status":"paused","shortLinkId":"0193a1b2-0000-7000-8000-000000000001"}',
		);
	});

	it("refuses to read an entry of a version it doesn't know", async () => {
		await local.binding.put(
			"def567",
			'{"v":2,"destination":"https://example.com/","status":"active","shortLinkId":"x"}',
		);

		await expect(
			new KvRedirectDirectory(local.binding).get(shortLinkCode("def567")),
		).rejects.toThrow("A redirect entry of an unknown version: 2");
	});
});
