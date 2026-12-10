import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";

describe("listShortLinkOwners", () => {
	it("answers each account that owns a link, once", async () => {
		const dependencies = shortLinkDependencies(NOW);
		const { createShortLink, listShortLinkOwners } = shortLinkUseCases(dependencies);
		for (const [accountId, code] of [
			[ANE, "anerena"],
			[JON, "jonena"],
			[ANE, "anerena-bi"],
		] as const) {
			// oxlint-disable-next-line no-await-in-loop -- created one after the other
			await createShortLink.execute({ accountId, destination: "example.com", code });
		}

		const result = await listShortLinkOwners.execute();

		expect(result.status).toBe("listed");
		expect(result.accountIds.toSorted()).toStrictEqual([ANE, JON]);
	});

	it("answers no one when there are no links", async () => {
		const { listShortLinkOwners } = shortLinkUseCases(shortLinkDependencies(NOW));

		expect(await listShortLinkOwners.execute()).toStrictEqual({
			status: "listed",
			accountIds: [],
		});
	});
});
