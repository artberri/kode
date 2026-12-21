import { describe, expect, it } from "vitest";

import { SaveLinkQrDesign } from "@/qr-code/application/save-link-qr-design";
import { defaultDesign } from "@/qr-code/domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "@/qr-code/infrastructure/__testing__/in-memory-link-qr-design-repository";
import { DAILY_LINK_LIMIT } from "@/short-links/domain/limits";
import { shortLinkDependencies } from "@/short-links/infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "@/short-links/infrastructure/__testing__/use-cases";
import type { ShortLinkRequest } from "@/short-links/infrastructure/web/link-list-handlers";
import { LINK_FORM_FIELDS } from "@/short-links/infrastructure/web/link-page-handlers";

import { handleCreateQrCode } from "../create-qr-code-handler";

const NOW = new Date("2026-12-21T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const APP_HOST = "app.kode.eus";
const FRAME_TEXT = "Eskaneatu";

function request(origin = `https://${APP_HOST}`): ShortLinkRequest {
	const values: Readonly<Record<string, string>> = { origin, host: APP_HOST };
	return {
		accountId: ACCOUNT_ID,
		headers: { get: (name: string) => values[name.toLowerCase()] ?? null },
		appHost: APP_HOST,
	};
}

function form(fields: Readonly<Record<string, string>>) {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) {
		data.set(name, value);
	}
	return data;
}

function setup(failingSave = false) {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	const designs = new InMemoryLinkQrDesignRepository();
	const realSave = new SaveLinkQrDesign(designs, dependencies.clock, dependencies.logger);
	const save = failingSave
		? {
				execute: async (): Promise<never> => {
					await Promise.resolve();
					throw new Error("D1 is down");
				},
			}
		: realSave;
	const create = async (fields: Record<string, string>, origin?: string) =>
		await handleCreateQrCode(
			{
				createShortLink: useCases.createShortLink,
				saveLinkQrDesign: save,
				logger: dependencies.logger,
				frameText: FRAME_TEXT,
			},
			form({ [LINK_FORM_FIELDS.destination]: "https://example.com", ...fields }),
			request(origin),
		);
	return { dependencies, designs, create };
}

describe("handleCreateQrCode", () => {
	it("creates the link, saves the default design and opens its QR kodea tab", async () => {
		const { dependencies, designs, create } = setup();

		const answer = await create({ [LINK_FORM_FIELDS.code]: "gabonak" });

		expect(answer).toStrictEqual({ status: "created", redirectTo: "/laburdurak/gabonak/qr" });
		expect(dependencies.links.all).toHaveLength(1);
		expect(designs.all.map(({ code, design }) => ({ code, design }))).toStrictEqual([
			{ code: "gabonak", design: defaultDesign(FRAME_TEXT) },
		]);
	});

	it("refuses a field as the new-link form does, and stores nothing", async () => {
		const { dependencies, designs, create } = setup();

		const answer = await create({ [LINK_FORM_FIELDS.destination]: "ez da helbide bat" });

		expect(answer).toMatchObject({
			status: "invalid",
			field: "destination",
			values: { destination: "ez da helbide bat" },
		});
		expect(dependencies.links.all).toHaveLength(0);
		expect(designs.all).toHaveLength(0);
	});

	it("refuses a post from another site", async () => {
		const { dependencies, designs, create } = setup();

		const answer = await create({}, "https://evil.example");

		expect(answer).toMatchObject({ status: "refused" });
		expect(dependencies.links.all).toHaveLength(0);
		expect(designs.all).toHaveLength(0);
	});

	it("says the account's limit is reached, and stores nothing more", async () => {
		const { dependencies, designs, create } = setup();
		for (let index = 0; index < DAILY_LINK_LIMIT; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- each link counts toward the limit before the next
			await create({ [LINK_FORM_FIELDS.code]: `kode-${index}` });
		}

		const answer = await create({ [LINK_FORM_FIELDS.code]: "gehiegi" });

		expect(answer).toMatchObject({ status: "limited", reason: "daily-limit" });
		expect(dependencies.links.all).toHaveLength(DAILY_LINK_LIMIT);
		expect(designs.all).toHaveLength(DAILY_LINK_LIMIT);
	});

	it("still opens the tab when the design can't be saved, and logs it", async () => {
		const { dependencies, create } = setup(true);

		const answer = await create({ [LINK_FORM_FIELDS.code]: "gabonak" });

		expect(answer).toStrictEqual({ status: "created", redirectTo: "/laburdurak/gabonak/qr" });
		expect(dependencies.links.all).toHaveLength(1);
		expect(dependencies.logger.entries).toContainEqual({
			event: "qr_code.create_qr_code",
			outcome: "design-not-saved",
		});
	});
});
