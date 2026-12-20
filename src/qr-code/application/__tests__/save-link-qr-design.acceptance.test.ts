import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { defaultDesign, type QrDesign } from "../../domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "../../infrastructure/__testing__/in-memory-link-qr-design-repository";
import { SaveLinkQrDesign } from "../save-link-qr-design";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const DESIGN = defaultDesign("Eskaneatu");
const SECRET_TEXT = "Nire testua";

function setup() {
	const designs = new InMemoryLinkQrDesignRepository();
	const clock = new FixedClock(NOW);
	const logger = new InMemoryLogger();
	return { designs, clock, logger, save: new SaveLinkQrDesign(designs, clock, logger) };
}

describe("saveLinkQrDesign", () => {
	it("stores the design of a link", async () => {
		const { save, designs } = setup();

		expect(
			await save.execute({ accountId: ANE, code: "gabonak", design: DESIGN }),
		).toStrictEqual({
			status: "saved",
		});

		expect(designs.all).toHaveLength(1);
		expect(designs.all[0]).toMatchObject({
			accountId: ANE,
			code: "gabonak",
			design: DESIGN,
			createdAt: NOW,
			updatedAt: NOW,
		});
	});

	it("replaces the design saved before, keeping its row", async () => {
		const { save, designs, clock } = setup();
		await save.execute({ accountId: ANE, code: "gabonak", design: DESIGN });
		const first = designs.all[0];
		clock.advance(60_000);
		const other: QrDesign = { ...DESIGN, dots: "square", frameText: "Hau da" };

		expect(
			await save.execute({ accountId: ANE, code: "gabonak", design: other }),
		).toStrictEqual({
			status: "saved",
		});

		expect(designs.all).toHaveLength(1);
		expect(designs.all[0]).toMatchObject({
			id: first?.id,
			design: other,
			createdAt: NOW,
			updatedAt: new Date(NOW.getTime() + 60_000),
		});
	});

	it("answers not-found and stores nothing when another account's design holds the code", async () => {
		const { save, designs } = setup();
		await save.execute({ accountId: ANE, code: "gabonak", design: DESIGN });

		const result = await save.execute({
			accountId: JON,
			code: "gabonak",
			design: { ...DESIGN, dots: "square" },
		});

		expect(result).toStrictEqual({ status: "not-found" });
		expect(designs.all).toHaveLength(1);
		expect(designs.all[0]).toMatchObject({ accountId: ANE, design: DESIGN });
	});

	it.each([
		["a frame that isn't in the designer", { ...DESIGN, frame: "banner" }],
		["a colour that isn't #RRGGBB", { ...DESIGN, colours: { ...DESIGN.colours, qr: "red" } }],
		["frame text over 16 characters", { ...DESIGN, frameText: "x".repeat(17) }],
		["a field the designer doesn't have", { ...DESIGN, glow: true }],
		["no design at all", undefined],
	])("answers invalid and stores nothing for %s", async (_name, design) => {
		const { save, designs } = setup();

		expect(await save.execute({ accountId: ANE, code: "gabonak", design })).toStrictEqual({
			status: "invalid",
		});
		expect(designs.all).toStrictEqual([]);
	});

	it("logs the outcome without any part of the design", async () => {
		const { save, logger } = setup();

		await save.execute({
			accountId: ANE,
			code: "gabonak",
			design: { ...DESIGN, frameText: SECRET_TEXT },
		});
		await save.execute({ accountId: ANE, code: "gabonak", design: { frameText: SECRET_TEXT } });

		expect(logger.entries.map((entry) => entry.outcome)).toStrictEqual(["saved", "invalid"]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain(SECRET_TEXT);
		expect(logged).not.toContain("#2A1740");
	});
});
