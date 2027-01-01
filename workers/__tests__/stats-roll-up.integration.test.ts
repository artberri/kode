import { afterAll, assert, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { uuidv7 } from "@/shared/db/uuidv7";
import { startLocalKv } from "@/short-links/infrastructure/__testing__/redirect-directory-backends";
import { storeShortLink } from "@/short-links/infrastructure/__testing__/stored-short-links";

import jobs from "../jobs";
import { STATS_CRON } from "../jobs-crons";

// The jobs Worker's entry with a local D1 and KV and a stub of the Analytics SQL binding: the
// roll-up runs on its own cron and on no other (docs/decisions/0024-jobs-worker.md). The real
// query can't run locally, so launch day checks it (docs/LAUNCH.md).

describe("the stats roll-up in the jobs Worker", () => {
	let d1: LocalD1;
	let kv: Awaited<ReturnType<typeof startLocalKv>>;
	let env: JobsEnv;
	const query = vi.fn<(request: { query: string }) => Promise<{ data: unknown[] }>>();

	beforeAll(async () => {
		[d1, kv] = await Promise.all([startLocalD1(), startLocalKv()]);
		env = Object.assign({ DB: d1.binding, LINKS: kv.binding }, { ANALYTICS_SQL: { query } });
	}, 60_000);

	afterAll(async () => {
		await Promise.all([d1.dispose(), kv.dispose()]);
	});

	beforeEach(() => {
		query.mockReset();
		query.mockResolvedValue({ data: [] });
	});

	async function run(cron: string) {
		const controller = { cron, scheduledTime: Date.now(), noRetry: vi.fn<() => void>() };
		await jobs.scheduled(controller, env);
	}

	it("reads the hits and totals them on its own cron, and remembers where it got to", async () => {
		await storeShortLink(env, { accountId: uuidv7(), code: "totalak" });
		const link = await d1.binding
			.prepare("SELECT id FROM short_links WHERE code = ?")
			.bind("totalak")
			.first<{ id: string }>();
		assert(link);
		const hour = Math.floor(Date.now() / 3_600_000) * 3_600_000 - 2 * 3_600_000;
		query.mockResolvedValueOnce({
			data: [
				{
					link: link.id,
					hour: String(hour / 1000),
					kind: "click",
					country: "ES",
					hits: "3",
				},
			],
		});

		await run(STATS_CRON);

		const { results } = await d1.binding
			.prepare(
				"SELECT kind, hits, country FROM stats_hourly WHERE short_link_id = ? ORDER BY kind",
			)
			.bind(link.id)
			.all();
		expect(results).toStrictEqual([
			{ kind: "all", hits: 3, country: '{"ES":3}' },
			{ kind: "click", hits: 3, country: '{"ES":3}' },
		]);
		const state = await d1.binding.prepare("SELECT up_to_ms FROM stats_roll_up").all();
		expect(state.results).toHaveLength(1);
	});

	it("does not read any hits on the daily cron", async () => {
		await run("0 3 * * *");

		expect(query).not.toHaveBeenCalled();
	});

	it("fails the run when the hits can't be read", async () => {
		query.mockRejectedValue(new Error("down"));

		await expect(run(STATS_CRON)).rejects.toThrow("down");
	});
});
