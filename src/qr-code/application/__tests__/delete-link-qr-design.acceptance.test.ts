import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { defaultDesign } from "../../domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "../../infrastructure/__testing__/in-memory-link-qr-design-repository";
import { DeleteLinkQrDesign } from "../delete-link-qr-design";
import { SaveLinkQrDesign } from "../save-link-qr-design";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";

async function setup() {
	const designs = new InMemoryLinkQrDesignRepository();
	const logger = new InMemoryLogger();
	const clock = new FixedClock(NOW);
	const save = new SaveLinkQrDesign(designs, clock, logger);
	await save.execute({ accountId: ANE, code: "bat", design: defaultDesign("Sekretua") });
	await save.execute({ accountId: ANE, code: "bi", design: defaultDesign("Kaixo") });
	logger.entries.length = 0;
	return { designs, logger, run: new DeleteLinkQrDesign(designs, clock, logger) };
}

describe("deleteLinkQrDesign", () => {
	it("deletes the design of the link and no other", async () => {
		const { designs, run } = await setup();

		expect(await run.execute({ accountId: ANE, code: "bat" })).toStrictEqual({
			status: "deleted",
		});

		expect(designs.all.map((saved) => saved.code)).toStrictEqual(["bi"]);
	});

	it("is a no-op for a link without a design, and when run twice", async () => {
		const { designs, run } = await setup();
		await run.execute({ accountId: ANE, code: "bat" });

		expect(await run.execute({ accountId: ANE, code: "bat" })).toStrictEqual({
			status: "none",
		});
		expect(await run.execute({ accountId: ANE, code: "hiru" })).toStrictEqual({
			status: "none",
		});

		expect(designs.all).toHaveLength(1);
	});

	it("logs the outcome without the code or any part of the design", async () => {
		const { logger, run } = await setup();

		await run.execute({ accountId: ANE, code: "bat" });

		expect(logger.entries).toStrictEqual([
			{ event: "qr_code.delete_link_qr_design", outcome: "deleted", durationMs: 0 },
		]);
	});
});
