import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ShortLinkRepository } from "../../application/short-link-repository";
import { newShortLink } from "../__testing__/fixtures";
import {
	type OpenShortLinkBackend,
	SHORT_LINK_BACKENDS,
} from "../__testing__/short-link-repository-backends";

const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const NOW = new Date("2026-12-10T10:00:00.123Z");

describe.each(SHORT_LINK_BACKENDS)("ShortLinkRepository codes filter, $name", (backend) => {
	let store: OpenShortLinkBackend;
	let links: ShortLinkRepository;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		links = await store.empty();
	});

	async function saveAll(...all: readonly Parameters<ShortLinkRepository["save"]>[0][]) {
		for (const link of all) {
			// oxlint-disable-next-line no-await-in-loop -- saved in order, as a person creates them
			expect(await links.save(link)).toEqual({ status: "saved" });
		}
	}

	it(
		"keeps only the links whose code is listed, with more than 100 codes, and counts them",
		{ timeout: 30_000 },
		async () => {
			await saveAll(
				...Array.from({ length: 130 }, (_, index) =>
					newShortLink({
						accountId: ANE,
						code: `code-${index + 1}`,
						now: new Date(NOW.getTime() + index),
					}),
				),
			);
			const codes = Array.from({ length: 130 }, (_, index) => `code-${index + 1}`).filter(
				(code) => Number(code.slice(5)) % 5 !== 0,
			);

			const page = await links.listByAccount(ANE, {
				search: undefined,
				after: undefined,
				limit: 10,
				codes: [...codes, "no-link"],
			});

			expect(page.total).toBe(104);
			expect(page.links.map((link) => link.code)).toEqual([
				"code-129",
				"code-128",
				"code-127",
				"code-126",
				"code-124",
				"code-123",
				"code-122",
				"code-121",
				"code-119",
				"code-118",
			]);
		},
	);

	it("lists nothing for an empty list of codes, and every link for none", async () => {
		await saveAll(
			newShortLink({ accountId: ANE, code: "abc234", now: NOW }),
			newShortLink({ accountId: ANE, code: "xyz789", now: NOW }),
		);
		const total = async (codes?: readonly string[]) =>
			(
				await links.listByAccount(ANE, {
					search: undefined,
					after: undefined,
					limit: 10,
					codes,
				})
			).total;

		expect(await total([])).toBe(0);
		expect(await total()).toBe(2);
	});

	it("combines the codes with the search and keeps to the account's own links", async () => {
		await saveAll(
			newShortLink({ accountId: ANE, code: "abc234", title: "Azoka", now: NOW }),
			newShortLink({ accountId: ANE, code: "xyz789", title: "Azoka", now: NOW }),
			newShortLink({ accountId: ANE, code: "def456", title: "Beste bat", now: NOW }),
			newShortLink({ accountId: JON, code: "jon123", title: "Azoka", now: NOW }),
		);

		const page = await links.listByAccount(ANE, {
			search: "azoka",
			after: undefined,
			limit: 10,
			codes: ["abc234", "def456", "jon123"],
		});

		expect(page.links.map((link) => link.code)).toEqual(["abc234"]);
		expect(page.total).toBe(1);
	});
});
