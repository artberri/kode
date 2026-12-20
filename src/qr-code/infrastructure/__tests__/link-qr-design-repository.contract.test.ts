import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { LinkQrDesignRepository } from "../../application/link-qr-design-repository";
import { LinkQrDesign } from "../../domain/link-qr-design";
import { defaultDesign } from "../../domain/qr-design";
import {
	LINK_QR_DESIGN_BACKENDS,
	type OpenLinkQrDesignBackend,
} from "../__testing__/link-qr-design-repository-backends";

const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const NOW = new Date("2026-12-20T10:00:00.123Z");
const LATER = new Date("2026-12-21T09:30:00.456Z");
const DESIGN = defaultDesign("Eskaneatu");

function designed(id: number, accountId: string, code: string) {
	return LinkQrDesign.create({
		id: `0193a1b2-0000-7000-8000-${String(id).padStart(12, "0")}`,
		accountId,
		code,
		design: DESIGN,
		now: NOW,
	});
}

describe.each(LINK_QR_DESIGN_BACKENDS)("LinkQrDesignRepository, $name", (backend) => {
	let store: OpenLinkQrDesignBackend;
	let designs: LinkQrDesignRepository;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		designs = await store.empty();
	});

	it("reads a saved design back by its code, whole", async () => {
		const saved = designed(1, ANE, "gabonak");

		expect(await designs.save(saved)).toStrictEqual({ status: "saved" });

		expect(await designs.findByCode(ANE, "gabonak")).toStrictEqual(saved);
	});

	it("finds nothing for an unknown code, and for another account's", async () => {
		await designs.save(designed(1, ANE, "gabonak"));

		expect(await designs.findByCode(ANE, "besteak")).toBeUndefined();
		expect(await designs.findByCode(JON, "gabonak")).toBeUndefined();
	});

	it("replaces a design saved again under the same id", async () => {
		const first = designed(1, ANE, "gabonak");
		await designs.save(first);
		const second = first.redesign({ ...DESIGN, dots: "square", frameText: "Hau da" }, LATER);

		expect(await designs.save(second)).toStrictEqual({ status: "saved" });

		expect(await designs.findByCode(ANE, "gabonak")).toStrictEqual(second);
		expect(await designs.listByAccount(ANE)).toHaveLength(1);
	});

	it("answers conflict for a code another account's design holds", async () => {
		await designs.save(designed(1, ANE, "gabonak"));

		expect(await designs.save(designed(2, JON, "gabonak"))).toStrictEqual({
			status: "conflict",
		});

		expect(await designs.listByAccount(JON)).toStrictEqual([]);
	});

	it("lists the account's designs, newest first", async () => {
		await designs.save(designed(1, ANE, "bat"));
		await designs.save(designed(2, ANE, "bi"));
		await designs.save(designed(3, JON, "hiru"));

		const listed = await designs.listByAccount(ANE);

		expect(listed.map((design) => design.code)).toStrictEqual(["bi", "bat"]);
	});

	it("lists each owner once", async () => {
		await designs.save(designed(1, ANE, "bat"));
		await designs.save(designed(2, ANE, "bi"));
		await designs.save(designed(3, JON, "hiru"));

		expect([...(await designs.ownerIds())].toSorted()).toStrictEqual([ANE, JON]);
	});

	it("deletes the design of a code, and does nothing for one without", async () => {
		await designs.save(designed(1, ANE, "bat"));
		await designs.save(designed(2, ANE, "bi"));

		await designs.deleteByCode("bat");
		await designs.deleteByCode("bat");

		expect((await designs.listByAccount(ANE)).map((design) => design.code)).toStrictEqual([
			"bi",
		]);
	});

	it("deletes every design of an account and no other account's, twice over", async () => {
		await designs.save(designed(1, ANE, "bat"));
		await designs.save(designed(2, ANE, "bi"));
		await designs.save(designed(3, JON, "hiru"));

		await designs.deleteByAccount(ANE);
		await designs.deleteByAccount(ANE);

		expect(await designs.listByAccount(ANE)).toStrictEqual([]);
		expect(await designs.listByAccount(JON)).toHaveLength(1);
	});
});
