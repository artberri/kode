import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ShortLinkRepository } from "../../application/short-link-repository";
import { NO_CAMPAIGN } from "../../domain/campaign";
import { destination, newShortLink, shortLinkCode } from "../__testing__/fixtures";
import {
	type OpenShortLinkBackend,
	SHORT_LINK_BACKENDS,
} from "../__testing__/short-link-repository-backends";

const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const NOW = new Date("2026-12-10T10:00:00.123Z");
const LATER = new Date("2026-12-11T09:30:00.456Z");

/** `count` new links of Ane's, one millisecond apart, oldest first, coded `code-1` onwards. */
function anesLinks(count: number) {
	return Array.from({ length: count }, (_, index) =>
		newShortLink({
			accountId: ANE,
			code: `code-${index + 1}`,
			now: new Date(NOW.getTime() + index),
		}),
	);
}

describe.each(SHORT_LINK_BACKENDS)("ShortLinkRepository, $name", (backend) => {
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

	it("reads a saved link back by its code, with its title and campaign", async () => {
		const link = newShortLink({
			accountId: ANE,
			code: "gabonak",
			destination: "https://example.com/azoka?egun=1#ordutegia",
			title: "Gabonetako azoka",
			campaign: { source: "newsletter", medium: undefined, campaign: "gabonak" },
			now: NOW,
		});

		expect(await links.save(link)).toEqual({ status: "saved" });

		expect(await links.findByCode(shortLinkCode("gabonak"))).toEqual(link);
	});

	it("reads back a link with no title or campaign", async () => {
		const link = newShortLink({ accountId: ANE, code: "abc234", now: NOW });
		await saveAll(link);

		expect(await links.findByCode(link.code)).toEqual(link);
		expect(link).toMatchObject({ title: undefined, campaign: NO_CAMPAIGN });
	});

	it("finds nothing for a code no link holds", async () => {
		expect(await links.findByCode(shortLinkCode("abc234"))).toBeUndefined();
	});

	it("saves a changed link in place, under the same code", async () => {
		const link = newShortLink({ accountId: ANE, code: "abc234", now: NOW });
		await saveAll(link);
		const edited = link
			.edit(
				{
					destination: destination("https://example.org/berria"),
					title: "Berria",
					campaign: { source: "irratia", medium: "audio", campaign: undefined },
				},
				LATER,
			)
			.pause(LATER);

		expect(await links.save(edited)).toEqual({ status: "saved" });

		expect(await links.findByCode(link.code)).toEqual(edited);
		expect(
			(await links.listByAccount(ANE, { search: undefined, after: undefined, limit: 10 }))
				.total,
		).toBe(1);
	});

	it("refuses a code another link holds, and keeps the first", async () => {
		const first = newShortLink({ accountId: ANE, code: "abc234", now: NOW });
		await saveAll(first);

		const second = await links.save(
			newShortLink({ accountId: JON, code: "abc234", now: LATER }),
		);

		expect(second).toEqual({ status: "conflict" });
		expect(await links.findByCode(first.code)).toEqual(first);
	});

	it("saves only one of two links saved at once under the same code", async () => {
		const both = [
			newShortLink({ accountId: ANE, code: "abc234", now: NOW }),
			newShortLink({ accountId: JON, code: "abc234", now: NOW }),
		];

		const results = await Promise.all(both.map(async (link) => await links.save(link)));

		expect(results.map(({ status }) => status).toSorted()).toEqual(["conflict", "saved"]);
		const saved = both[results.findIndex(({ status }) => status === "saved")];
		expect(await links.findByCode(shortLinkCode("abc234"))).toEqual(saved);
	});

	it("deletes a link, and keeps its code taken for good", async () => {
		const link = newShortLink({ accountId: ANE, code: "abc234", now: NOW });
		await saveAll(link);

		await links.delete(link.id);

		expect(await links.findByCode(link.code)).toBeUndefined();
		expect(
			await links.save(newShortLink({ accountId: ANE, code: "abc234", now: LATER })),
		).toEqual({
			status: "conflict",
		});
	});

	it("deletes many links at once, keeps the others, and keeps their codes taken", async () => {
		const first = newShortLink({ accountId: ANE, code: "code-1", now: NOW });
		const second = newShortLink({ accountId: ANE, code: "code-2", now: NOW });
		const kept = newShortLink({ accountId: ANE, code: "code-3", now: NOW });
		await saveAll(first, second, kept);

		await links.deleteMany([first.id, second.id]);

		expect(await links.findAllByAccount(ANE)).toEqual([kept]);
		expect(
			await links.save(newShortLink({ accountId: JON, code: first.code, now: LATER })),
		).toEqual({ status: "conflict" });
	});

	it("deletes nothing for no ids, or unknown ones", async () => {
		const link = newShortLink({ accountId: ANE, code: "abc234", now: NOW });
		await saveAll(link);

		await links.deleteMany([]);
		await links.deleteMany([newShortLink({ accountId: ANE, code: "xyz789" }).id]);

		expect(await links.findByCode(link.code)).toEqual(link);
	});

	it("deletes nothing for an unknown id", async () => {
		const link = newShortLink({ accountId: ANE, code: "abc234", now: NOW });
		await saveAll(link);

		await links.delete(newShortLink({ accountId: ANE, code: "xyz789" }).id);

		expect(await links.findByCode(link.code)).toEqual(link);
	});

	it("lists only the account's links, newest first, with their total", async () => {
		const anes = anesLinks(3);
		const jons = newShortLink({ accountId: JON, code: "jon-1", now: LATER });
		await saveAll(...anes, jons);

		expect(
			await links.listByAccount(ANE, { search: undefined, after: undefined, limit: 10 }),
		).toEqual({
			links: anes.toReversed(),
			total: 3,
		});
	});

	it("lists `limit` links at a time, after the cursor, even a deleted one, and counts them all", async () => {
		const older = anesLinks(3);
		const deleted = newShortLink({ accountId: ANE, code: "deleted", now: LATER });
		const newest = newShortLink({
			accountId: ANE,
			code: "newest",
			now: new Date(LATER.getTime() + 1),
		});
		await saveAll(...older, deleted, newest);
		await links.delete(deleted.id);

		const page = await links.listByAccount(ANE, {
			search: undefined,
			after: deleted.id,
			limit: 2,
		});

		expect(page).toEqual({ links: older.toReversed().slice(0, 2), total: 4 });
	});

	it("finds every link of the account, newest first, and none of another's", async () => {
		const anes = anesLinks(3);
		await saveAll(...anes, newShortLink({ accountId: JON, code: "jon-1", now: LATER }));

		expect(await links.findAllByAccount(ANE)).toEqual(anes.toReversed());
		expect(await links.findAllByAccount("0193a1b2-0000-7000-8000-0000000000cc")).toEqual([]);
	});

	it("answers each account that owns a link once, and none whose links are all deleted", async () => {
		const deleted = newShortLink({
			accountId: "0193a1b2-0000-7000-8000-0000000000cc",
			code: "gone",
			now: NOW,
		});
		await saveAll(
			...anesLinks(2),
			newShortLink({ accountId: JON, code: "jon-1", now: LATER }),
			deleted,
		);
		await links.delete(deleted.id);

		expect((await links.ownerIds()).toSorted()).toEqual([ANE, JON]);
	});

	it("lists nothing for an account with no links", async () => {
		expect(
			await links.listByAccount(JON, { search: undefined, after: undefined, limit: 10 }),
		).toEqual({
			links: [],
			total: 0,
		});
	});

	it.each([
		["the title", "AZOKA", "gabonak"],
		["the destination", "Example.ORG", "udaberri"],
		["the code", "ABC", "abc234"],
	])(
		"keeps the links whose %s holds the search, ignoring case, and counts them",
		async (_, search, code) => {
			await saveAll(
				newShortLink({
					accountId: ANE,
					code: "gabonak",
					title: "Gabonetako azoka",
					now: NOW,
				}),
				newShortLink({
					accountId: ANE,
					code: "udaberri",
					destination: "https://example.org/",
					now: NOW,
				}),
				newShortLink({ accountId: ANE, code: "abc234", now: NOW }),
				newShortLink({
					accountId: JON,
					code: "jon-azoka",
					title: "Azoka",
					destination: "https://example.org/abc",
					now: NOW,
				}),
			);

			const page = await links.listByAccount(ANE, { search, after: undefined, limit: 10 });

			expect(page.links.map((link) => link.code)).toEqual([code]);
			expect(page.total).toBe(1);
		},
	);

	it.each(["%", "_", "\\"])("takes %s in a search as itself, not a pattern", async (search) => {
		await saveAll(
			newShortLink({ accountId: ANE, code: "abc234", title: "Gabonak", now: NOW }),
			newShortLink({ accountId: ANE, code: "xyz789", title: `100${search} doan`, now: NOW }),
		);

		const page = await links.listByAccount(ANE, { search, after: undefined, limit: 10 });

		expect(page.links.map((link) => link.code)).toEqual(["xyz789"]);
	});

	it("folds only ASCII letters in a search, as SQLite's lower() does", async () => {
		await saveAll(newShortLink({ accountId: ANE, code: "abc234", title: "Égunon", now: NOW }));

		const found = async (search: string) =>
			(await links.listByAccount(ANE, { search, after: undefined, limit: 10 })).total;

		expect(await found("GUNON")).toBe(1);
		expect(await found("égunon")).toBe(0);
	});

	it("keeps only the links whose code is listed, with more than 100 codes, and counts them", async () => {
		await saveAll(...anesLinks(150));
		const codes = Array.from({ length: 150 }, (_, index) => `code-${index + 1}`).filter(
			(code) => Number(code.slice(5)) % 2 === 0,
		);

		const page = await links.listByAccount(ANE, {
			search: undefined,
			after: undefined,
			limit: 10,
			codes: [...codes, "no-link"],
		});

		expect(page.total).toBe(75);
		expect(page.links.map((link) => link.code)).toEqual([
			"code-150",
			"code-148",
			"code-146",
			"code-144",
			"code-142",
			"code-140",
			"code-138",
			"code-136",
			"code-134",
			"code-132",
		]);
	});

	it("lists nothing for an empty list of codes, and every link for none", async () => {
		await saveAll(...anesLinks(2));
		const total = async (codes: readonly string[] | undefined) =>
			(
				await links.listByAccount(ANE, {
					search: undefined,
					after: undefined,
					limit: 10,
					codes,
				})
			).total;

		expect(await total([])).toBe(0);
		expect(await total(undefined)).toBe(2);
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
