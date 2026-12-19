import { describe, expect, it } from "vitest";

import { DAILY_LINK_LIMIT, TOTAL_LINK_LIMIT } from "../../../domain/limits";
import { shortLinkDependencies } from "../../__testing__/dependencies";
import { newShortLink } from "../../__testing__/fixtures";
import { shortLinkUseCases } from "../../__testing__/use-cases";
import type { ShortLinkRequest } from "../link-list-handlers";
import { handleCreate, LINK_FORM_FIELDS } from "../link-page-handlers";

const NOW = new Date("2026-12-14T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const APP_HOST = "app.kode.eus";

const REQUEST: ShortLinkRequest = {
	accountId: ACCOUNT_ID,
	headers: {
		get: (name: string) =>
			({ origin: `https://${APP_HOST}`, host: APP_HOST })[name.toLowerCase()] ?? null,
	},
	appHost: APP_HOST,
};

const TYPED = {
	destination: "kode.eus/azoka",
	code: "gure-denda",
	title: "Denda",
	source: "",
	medium: "",
	campaign: "",
};

function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const { createShortLink } = shortLinkUseCases(dependencies);
	const create = async () => {
		const data = new FormData();
		data.set(LINK_FORM_FIELDS.destination, TYPED.destination);
		data.set(LINK_FORM_FIELDS.code, TYPED.code);
		data.set(LINK_FORM_FIELDS.title, TYPED.title);
		return await handleCreate(createShortLink, data, REQUEST);
	};
	return { ...dependencies, create };
}

describe("creating a link with the full form, at a limit", () => {
	it("says the daily limit was reached, and gives back everything typed", async () => {
		const { create, creations, links } = setup();
		for (let index = 0; index < DAILY_LINK_LIMIT; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- noted one after the other
			await creations.record(ACCOUNT_ID, NOW);
		}

		expect(await create()).toStrictEqual({
			status: "limited",
			reason: "daily-limit",
			values: TYPED,
		});
		expect(links.all).toStrictEqual([]);
	});

	it("says the total limit was reached, and gives back everything typed", async () => {
		const { create, links } = setup();
		for (let index = 0; index < TOTAL_LINK_LIMIT; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- saved one after the other
			await links.save(
				newShortLink({ accountId: ACCOUNT_ID, code: `link-${index}`, now: NOW }),
			);
		}

		expect(await create()).toStrictEqual({
			status: "limited",
			reason: "total-limit",
			values: TYPED,
		});
	});
});
