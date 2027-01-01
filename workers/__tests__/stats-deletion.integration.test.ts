import { afterAll, assert, beforeAll, describe, expect, it, vi } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { uuidv7 } from "@/shared/db/uuidv7";
import { startLocalKv } from "@/short-links/infrastructure/__testing__/redirect-directory-backends";
import { storeShortLink } from "@/short-links/infrastructure/__testing__/stored-short-links";

import jobs from "../jobs";

// The jobs Worker's daily run on a local D1: it deletes the totals of links that are gone and the
// totals older than 25 months, and keeps the rest (docs/decisions/0024-jobs-worker.md).

const DAY = 24 * 60 * 60 * 1000;

describe("the stats clean-up in the jobs Worker's daily run", () => {
	let d1: LocalD1;
	let kv: Awaited<ReturnType<typeof startLocalKv>>;
	let env: JobsEnv;

	beforeAll(async () => {
		[d1, kv] = await Promise.all([startLocalD1(), startLocalKv()]);
		env = Object.assign({ DB: d1.binding, LINKS: kv.binding }, {});
	}, 60_000);

	afterAll(async () => {
		await Promise.all([d1.dispose(), kv.dispose()]);
	});

	const insertDaily = async (shortLinkId: string, dayMs: number) =>
		await d1.binding
			.prepare(
				"INSERT INTO stats_daily (id, account_id, short_link_id, day_ms, kind, hits, visitors, created_at, updated_at) VALUES (?, 'ane', ?, ?, 'all', 1, 1, 0, 0)",
			)
			.bind(uuidv7(), shortLinkId, dayMs)
			.run();

	it("deletes the totals of links that no longer exist and those over 25 months old", async () => {
		await storeShortLink(env, { accountId: uuidv7(), code: "bizirik" });
		const link = await d1.binding
			.prepare("SELECT id FROM short_links WHERE code = ?")
			.bind("bizirik")
			.first<{ id: string }>();
		assert(link);
		const today = Math.floor(Date.now() / DAY) * DAY;
		await insertDaily(link.id, today - DAY);
		await insertDaily(link.id, today - 800 * DAY);
		await insertDaily("gone-link", today - DAY);
		await d1.binding
			.prepare(
				"INSERT INTO stats_roll_up (id, up_to_ms, created_at, updated_at) VALUES ('roll-up', 0, 0, 0)",
			)
			.run();

		await jobs.scheduled(
			{ cron: "0 3 * * *", scheduledTime: Date.now(), noRetry: vi.fn<() => void>() },
			env,
		);

		const { results } = await d1.binding
			.prepare("SELECT short_link_id, day_ms FROM stats_daily")
			.all();
		expect(results).toStrictEqual([{ short_link_id: link.id, day_ms: today - DAY }]);
	});
});
