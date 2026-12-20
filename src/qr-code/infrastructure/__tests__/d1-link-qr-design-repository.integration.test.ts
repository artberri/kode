import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import { LinkQrDesign } from "../../domain/link-qr-design";
import { defaultDesign } from "../../domain/qr-design";
import { QR_DESIGN_VERSION, storedDesignJson } from "../../domain/stored-design";
import { D1LinkQrDesignRepository } from "../d1-link-qr-design-repository";

const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const NOW = Date.parse("2026-12-20T10:00:00.000Z");

describe("D1LinkQrDesignRepository rows", () => {
	let local: LocalD1;
	let designs: D1LinkQrDesignRepository;

	beforeAll(async () => {
		local = await startLocalD1();
		designs = new D1LinkQrDesignRepository(local.binding);
	});

	afterAll(async () => {
		await local.dispose();
	});

	async function insertRow(code: string, design: string, version: number) {
		await local.binding
			.prepare(
				"INSERT INTO qr_designs (id, account_id, short_link_code, design, design_version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
			)
			.bind(
				`0193a1b2-0000-7000-8000-${code.padStart(12, "0")}`,
				ANE,
				code,
				design,
				version,
				NOW,
				NOW,
			)
			.run();
	}

	it("writes the current version, as JSON", async () => {
		await designs.save(
			LinkQrDesign.create({
				id: "0193a1b2-0000-7000-8000-000000000001",
				accountId: ANE,
				code: "idatzia",
				design: defaultDesign("Kaixo"),
				now: new Date(NOW),
			}),
		);

		const row = await local.binding
			.prepare(
				"SELECT design, design_version FROM qr_designs WHERE short_link_code = 'idatzia'",
			)
			.first<{ design: string; design_version: number }>();

		expect(row).toStrictEqual({
			design: storedDesignJson(defaultDesign("Kaixo")),
			design_version: QR_DESIGN_VERSION,
		});
	});

	const DESIGN = defaultDesign("Kaixo");
	const BREAKING = { ...DESIGN, colours: { ...DESIGN.colours, qr: '#000000" x="' } };

	it.each([
		["corrupt data", "corrupt", "{not json", QR_DESIGN_VERSION],
		["a version newer than the code", "newer", JSON.stringify(DESIGN), QR_DESIGN_VERSION + 1],
		["a colour that breaks out of an SVG attribute", "breaking", JSON.stringify(BREAKING), 1],
	])(
		"reads a row with %s as a design with none, and leaves the row",
		async (_name, code, design, version) => {
			await insertRow(code, design, version);

			const read = await designs.findByCode(ANE, code);

			expect(read).toBeDefined();
			expect(read?.design).toBeUndefined();
			const row = await local.binding
				.prepare("SELECT design FROM qr_designs WHERE short_link_code = ?")
				.bind(code)
				.first<{ design: string }>();
			expect(row?.design).toBe(design);
		},
	);
});
