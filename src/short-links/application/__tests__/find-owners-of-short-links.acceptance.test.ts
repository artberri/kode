import { assert, describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";

describe("findOwnersOfShortLinks", () => {
	it("answers the owner of each link that exists and leaves out the others", async () => {
		const dependencies = shortLinkDependencies(NOW);
		const { createShortLink, deleteShortLink, findOwnersOfShortLinks } =
			shortLinkUseCases(dependencies);
		await createShortLink.execute({
			accountId: ANE,
			destination: "example.com",
			code: "anerena",
		});
		await createShortLink.execute({
			accountId: JON,
			destination: "example.com",
			code: "jonena",
		});
		const [first] = await dependencies.links.findAllByAccount(ANE);
		const [second] = await dependencies.links.findAllByAccount(JON);
		assert(first);
		assert(second);
		await deleteShortLink.execute({ accountId: JON, code: second.code });

		const result = await findOwnersOfShortLinks.execute([first.id, second.id, "unknown"]);

		expect(result).toStrictEqual({
			status: "found",
			owners: [{ shortLinkId: first.id, accountId: ANE }],
		});
	});
});
