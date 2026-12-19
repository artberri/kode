import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { startLocalKv } from "@/short-links/infrastructure/__testing__/redirect-directory-backends";

import jobs from "../jobs";
import { BLOCKLIST_CRON } from "../jobs-crons";

// The jobs Worker's `scheduled` handler over a local D1, with `fetch` stubbed: the tests never
// download a feed, and the import runs only on its own cron expression.

describe("the blocklist import in the jobs Worker", () => {
	let d1: LocalD1;
	let kv: Awaited<ReturnType<typeof startLocalKv>>;
	let env: JobsEnv;

	beforeAll(async () => {
		[d1, kv] = await Promise.all([startLocalD1(), startLocalKv()]);
		env = { DB: d1.binding, LINKS: kv.binding };
	}, 60_000);

	afterAll(async () => {
		await Promise.all([d1.dispose(), kv.dispose()]);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	async function run(cron: string) {
		const controller = { cron, scheduledTime: Date.now(), noRetry: vi.fn<() => void>() };
		await jobs.scheduled(controller, env);
	}

	it("imports the feeds on its own cron, and nothing else", async () => {
		// CERT Polska's feed comes first, and the other three are down.
		const fetcher = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(new Response("evil.example\nphish.example\n"))
			.mockResolvedValue(new Response("down", { status: 503 }));
		vi.stubGlobal("fetch", fetcher);

		await run(BLOCKLIST_CRON);

		const rows = await d1.binding
			.prepare("SELECT feed, value FROM blocklist_entries ORDER BY value")
			.all();
		expect(rows.results).toStrictEqual([
			{ feed: "cert-pl", value: "evil.example" },
			{ feed: "cert-pl", value: "phish.example" },
		]);
		expect(fetcher).toHaveBeenCalledTimes(4);
	});

	it("doesn't download anything on the daily cron", async () => {
		const fetcher = vi.fn<typeof fetch>();
		vi.stubGlobal("fetch", fetcher);

		await run("0 3 * * *");

		expect(fetcher).not.toHaveBeenCalled();
	});
});
