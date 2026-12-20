import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { GetLinkQrDesign } from "../../../application/get-link-qr-design";
import { SaveLinkQrDesign } from "../../../application/save-link-qr-design";
import { defaultDesign } from "../../../domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "../../__testing__/in-memory-link-qr-design-repository";
import { type DesignRequest, handleSaveLinkQrDesign } from "../save-link-qr-design-handler";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const APP_HOST = "app.kode.eus";
const DESIGN = defaultDesign("Eskaneatu");

function request(accountId: string, origin = `https://${APP_HOST}`): DesignRequest {
	const values: Readonly<Record<string, string>> = { origin, host: APP_HOST };
	return {
		accountId,
		headers: { get: (name: string) => values[name.toLowerCase()] ?? null },
		appHost: APP_HOST,
	};
}

/** Ane owns the link `gabonak`, as short-links would tell the route. */
// oxlint-disable-next-line require-await -- the port is async, the fake answers at once
const ownedLinkCode = async (accountId: string, code: string) =>
	accountId === ANE && code === "gabonak" ? code : undefined;

function setup() {
	const designs = new InMemoryLinkQrDesignRepository();
	const useCase = new SaveLinkQrDesign(designs, new FixedClock(NOW), new InMemoryLogger());
	const get = new GetLinkQrDesign(designs);
	const save = async (accountId: string, code: string, design: unknown, origin?: string) =>
		await handleSaveLinkQrDesign(
			useCase,
			ownedLinkCode,
			{ code, design },
			request(accountId, origin),
		);
	return { save, get };
}

describe("handleSaveLinkQrDesign", () => {
	it("saves the design of the account's link, and the tab then loads it", async () => {
		const { save, get } = setup();

		expect(await save(ANE, "gabonak", DESIGN)).toStrictEqual({ status: "saved" });

		expect(await get.execute({ accountId: ANE, code: "gabonak" })).toStrictEqual({
			status: "saved",
			design: DESIGN,
			savedAt: NOW,
		});
	});

	it("answers not-found, and stores nothing, for another account's link or an unknown code", async () => {
		const { save, get } = setup();

		expect(await save(JON, "gabonak", DESIGN)).toStrictEqual({ status: "not-found" });
		expect(await save(ANE, "ezezaguna", DESIGN)).toStrictEqual({ status: "not-found" });

		expect(await get.execute({ accountId: ANE, code: "gabonak" })).toStrictEqual({
			status: "none",
		});
	});

	it("answers invalid for a design the designer can't make", async () => {
		const { save } = setup();

		expect(await save(ANE, "gabonak", { ...DESIGN, dots: "star" })).toStrictEqual({
			status: "invalid",
		});
	});

	it("refuses a post from another origin", async () => {
		const { save, get } = setup();

		expect(await save(ANE, "gabonak", DESIGN, "https://beste.example")).toStrictEqual({
			status: "refused",
		});
		expect(await get.execute({ accountId: ANE, code: "gabonak" })).toStrictEqual({
			status: "none",
		});
	});
});
