import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import type { CreateShortLinkInput } from "../create-short-link";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const { createShortLink } = shortLinkUseCases(dependencies);
	const create = async (input: Omit<CreateShortLinkInput, "accountId">) =>
		await createShortLink.execute({ accountId: ACCOUNT_ID, ...input });
	return { ...dependencies, create };
}

describe("createShortLink against the blocklist", () => {
	it("refuses a destination on the blocklist, checked with its campaign, and stores nothing", async () => {
		const { create, links, directory, checker, random } = setup();
		checker.listUrl("host.example", "/wp/login");
		random.willDraw("abc234");

		expect(await create({ destination: "https://host.example/wp/login/step" })).toStrictEqual({
			status: "invalid",
			field: "destination",
			reason: "unsafe-destination",
		});

		expect(links.all).toHaveLength(0);
		expect(directory.entries.size).toBe(0);
		expect(checker.asked).toStrictEqual([["https://host.example/wp/login/step"]]);
	});

	it("checks the final destination, with its campaign, and notes when", async () => {
		const { create, links, checker, random } = setup();
		random.willDraw("abc234");

		await create({ destination: "example.com/a", source: "newsletter" });

		expect(checker.asked).toStrictEqual([["https://example.com/a?utm_source=newsletter"]]);
		expect(links.all[0]?.checkedAt).toStrictEqual(NOW);
	});

	it("doesn't check a destination that was already refused, nor ask about a refused code", async () => {
		const { create, checker } = setup();

		await create({ destination: "https://127.0.0.1/" });
		await create({ destination: "example.com", code: "ab" });

		expect(checker.asked).toHaveLength(0);
	});

	it("never logs the address it refused", async () => {
		const { create, checker, logger } = setup();
		checker.listDomain("evil.example");

		await create({ destination: "https://evil.example/x" });

		expect(logger.entries).toStrictEqual([
			{ event: "short_links.create_short_link", outcome: "invalid", durationMs: 0 },
		]);
		expect(JSON.stringify(logger.entries)).not.toContain("evil");
	});
});
