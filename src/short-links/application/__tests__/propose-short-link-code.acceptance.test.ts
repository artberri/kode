import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-14T10:00:00.000Z");

describe("proposeShortLinkCode", () => {
	it("proposes a random code for the full form's code field", async () => {
		const dependencies = shortLinkDependencies(NOW);
		const { proposeShortLinkCode } = shortLinkUseCases(dependencies);
		dependencies.random.willDraw("m4k8tq");

		expect(await proposeShortLinkCode.execute()).toStrictEqual({ code: "m4k8tq" });
	});
});
