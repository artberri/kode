import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { LinkQrDesign } from "../../domain/link-qr-design";
import { defaultDesign } from "../../domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "../../infrastructure/__testing__/in-memory-link-qr-design-repository";
import { GetLinkQrDesign } from "../get-link-qr-design";
import { SaveLinkQrDesign } from "../save-link-qr-design";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const DESIGN = defaultDesign("Eskaneatu");

function setup() {
	const designs = new InMemoryLinkQrDesignRepository();
	const save = new SaveLinkQrDesign(designs, new FixedClock(NOW), new InMemoryLogger());
	return { designs, save, get: new GetLinkQrDesign(designs) };
}

describe("getLinkQrDesign", () => {
	it("answers saved with the design and when it was saved", async () => {
		const { save, get } = setup();
		await save.execute({ accountId: ANE, code: "gabonak", design: DESIGN });

		expect(await get.execute({ accountId: ANE, code: "gabonak" })).toStrictEqual({
			status: "saved",
			design: DESIGN,
			savedAt: NOW,
		});
	});

	it("answers none when nothing was saved, and for another account's design", async () => {
		const { save, get } = setup();
		await save.execute({ accountId: ANE, code: "gabonak", design: DESIGN });

		expect(await get.execute({ accountId: ANE, code: "besteak" })).toStrictEqual({
			status: "none",
		});
		expect(await get.execute({ accountId: JON, code: "gabonak" })).toStrictEqual({
			status: "none",
		});
	});

	it("answers unreadable for a row that can't be read as a design", async () => {
		const { designs, get } = setup();
		await designs.save(
			LinkQrDesign.restore({
				id: "0193a1b2-0000-7000-8000-000000000001",
				accountId: ANE,
				code: "gabonak",
				design: undefined,
				createdAt: NOW,
				updatedAt: NOW,
			}),
		);

		expect(await get.execute({ accountId: ANE, code: "gabonak" })).toStrictEqual({
			status: "unreadable",
		});
		expect(designs.all).toHaveLength(1);
	});
});
