import { describe, expect, it } from "vitest";

import { CREATIONS_KEPT_MS } from "../../domain/limits";
import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { DeleteOldShortLinkCreations } from "../delete-old-short-link-creations";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

describe("deleteOldShortLinkCreations", () => {
	it("deletes the creations made 24 hours ago or earlier, says how many, and keeps the rest", async () => {
		const { creations, clock, logger } = shortLinkDependencies(NOW);
		await creations.record(ACCOUNT_ID, new Date(NOW.getTime() - CREATIONS_KEPT_MS - 1000));
		await creations.record(ACCOUNT_ID, new Date(NOW.getTime() - CREATIONS_KEPT_MS));
		await creations.record(ACCOUNT_ID, new Date(NOW.getTime() - CREATIONS_KEPT_MS + 1));
		await creations.record(ACCOUNT_ID, NOW);

		const result = await new DeleteOldShortLinkCreations(creations, clock, logger).execute();

		expect(result).toStrictEqual({ status: "deleted", count: 2 });
		expect(creations.all.map(({ createdAt }) => createdAt)).toStrictEqual([
			new Date(NOW.getTime() - CREATIONS_KEPT_MS + 1),
			NOW,
		]);
		expect(logger.entries).toStrictEqual([
			{
				event: "short_links.delete_old_short_link_creations",
				outcome: "deleted",
				durationMs: 0,
				count: 2,
			},
		]);
	});
});
