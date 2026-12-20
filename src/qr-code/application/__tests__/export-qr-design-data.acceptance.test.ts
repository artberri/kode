import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { LinkQrDesign } from "../../domain/link-qr-design";
import { defaultDesign } from "../../domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "../../infrastructure/__testing__/in-memory-link-qr-design-repository";
import { ExportQrDesignData } from "../export-qr-design-data";
import { SaveLinkQrDesign } from "../save-link-qr-design";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const DESIGN = defaultDesign("Eskaneatu");

describe("exportQrDesignData", () => {
	it("gives each design of the account with its link's code and when it was saved", async () => {
		const designs = new InMemoryLinkQrDesignRepository();
		const clock = new FixedClock(NOW);
		const save = new SaveLinkQrDesign(designs, clock, new InMemoryLogger());
		await save.execute({ accountId: ANE, code: "gabonak", design: DESIGN });
		clock.advance(1000);
		await save.execute({ accountId: JON, code: "jonena", design: DESIGN });
		await designs.save(
			LinkQrDesign.restore({
				id: "0193a1b2-0000-7000-8000-000000000001",
				accountId: ANE,
				code: "hautsia",
				design: undefined,
				createdAt: NOW,
				updatedAt: NOW,
			}),
		);

		const data = await new ExportQrDesignData(designs).execute(ANE);

		expect(data).toStrictEqual({
			qrDesigns: [
				{ code: "gabonak", design: DESIGN, savedAt: NOW },
				{ code: "hautsia", design: null, savedAt: NOW },
			],
		});
	});

	it("gives an empty list for an account with no design", async () => {
		const data = await new ExportQrDesignData(new InMemoryLinkQrDesignRepository()).execute(
			ANE,
		);

		expect(data).toStrictEqual({ qrDesigns: [] });
	});
});
