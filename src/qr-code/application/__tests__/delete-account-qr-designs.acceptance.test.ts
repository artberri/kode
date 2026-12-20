import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { defaultDesign } from "../../domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "../../infrastructure/__testing__/in-memory-link-qr-design-repository";
import { DeleteAccountQrDesigns } from "../delete-account-qr-designs";
import { SaveLinkQrDesign } from "../save-link-qr-design";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";

async function setup() {
	const designs = new InMemoryLinkQrDesignRepository();
	const logger = new InMemoryLogger();
	const clock = new FixedClock(NOW);
	const save = new SaveLinkQrDesign(designs, clock, logger);
	for (const [accountId, code] of [
		[ANE, "bat"],
		[ANE, "bi"],
		[JON, "hiru"],
	] as const) {
		// oxlint-disable-next-line no-await-in-loop -- saved one after the other
		await save.execute({ accountId, code, design: defaultDesign("Kaixo") });
	}
	return { designs, run: new DeleteAccountQrDesigns(designs, clock, logger) };
}

describe("deleteAccountQrDesigns", () => {
	it("deletes every design of the account and no other account's", async () => {
		const { designs, run } = await setup();

		expect(await run.execute(ANE)).toStrictEqual({ status: "deleted", count: 2 });

		expect(designs.all.map((saved) => saved.accountId)).toStrictEqual([JON]);
	});

	it("is safe to run twice", async () => {
		const { designs, run } = await setup();
		await run.execute(ANE);

		expect(await run.execute(ANE)).toStrictEqual({ status: "deleted", count: 0 });

		expect(designs.all).toHaveLength(1);
	});
});
