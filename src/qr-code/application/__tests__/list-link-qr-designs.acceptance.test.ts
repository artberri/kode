import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { LinkQrDesign } from "../../domain/link-qr-design";
import { defaultDesign } from "../../domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "../../infrastructure/__testing__/in-memory-link-qr-design-repository";
import { ListLinkQrDesigns } from "../list-link-qr-designs";
import { SaveLinkQrDesign } from "../save-link-qr-design";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const DESIGN = defaultDesign("Eskaneatu");

describe("listLinkQrDesigns", () => {
	it("gives the account's readable designs by code, and no other account's", async () => {
		const designs = new InMemoryLinkQrDesignRepository();
		const save = new SaveLinkQrDesign(designs, new FixedClock(NOW), new InMemoryLogger());
		await save.execute({ accountId: ANE, code: "gabonak", design: DESIGN });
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

		const result = await new ListLinkQrDesigns(designs).execute({ accountId: ANE });

		expect(result).toStrictEqual({ designs: [{ code: "gabonak", design: DESIGN }] });
	});

	it("gives none for an account without designs", async () => {
		const result = await new ListLinkQrDesigns(new InMemoryLinkQrDesignRepository()).execute({
			accountId: ANE,
		});

		expect(result).toStrictEqual({ designs: [] });
	});
});
