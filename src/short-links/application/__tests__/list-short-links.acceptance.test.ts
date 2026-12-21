import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import type { CreateShortLinkInput } from "../create-short-link";
import type { ListShortLinksInput } from "../list-short-links";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";

function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const { createShortLink, listShortLinks } = shortLinkUseCases(dependencies);
	/** Creates the links one millisecond apart, in order, so the last one is the newest. */
	const create = async (...inputs: readonly Omit<CreateShortLinkInput, "accountId">[]) => {
		for (const input of inputs) {
			dependencies.clock.advance(1);
			// oxlint-disable-next-line no-await-in-loop -- each link must be created after the one before it
			await createShortLink.execute({ accountId: ACCOUNT_ID, ...input });
			// The daily limit has its own tests: a long list needs more than 50 links in a day.
			// oxlint-disable-next-line no-await-in-loop -- between two creations
			await dependencies.creations.deleteByAccount(ACCOUNT_ID);
		}
	};
	const list = async (input: Omit<ListShortLinksInput, "accountId"> = {}) =>
		await listShortLinks.execute({ accountId: ACCOUNT_ID, ...input });
	const codes = async (input: Omit<ListShortLinksInput, "accountId"> = {}) => {
		const result = await list(input);
		return result.links.map(({ code }) => code);
	};
	return { ...dependencies, createShortLink, create, list, codes };
}

describe("listShortLinks", () => {
	it("answers an account with no links with an empty list", async () => {
		const { list } = setup();

		expect(await list()).toStrictEqual({
			status: "listed",
			links: [],
			total: 0,
			next: undefined,
		});
	});

	it("lists only the caller's links, newest first, as their owner sees them", async () => {
		const { create, createShortLink, list } = setup();
		await create(
			{ destination: "https://example.com/", code: "lehena", title: "Lehena" },
			{ destination: "https://example.org/", code: "bigarrena", medium: "email" },
		);
		await createShortLink.execute({
			accountId: OTHER_ACCOUNT_ID,
			destination: "https://example.net/",
			code: "bestearena",
		});

		expect(await list()).toStrictEqual({
			status: "listed",
			links: [
				{
					code: "bigarrena",
					destination: "https://example.org/",
					title: undefined,
					source: undefined,
					medium: "email",
					campaign: undefined,
					status: "active",
					createdAt: new Date(NOW.getTime() + 2),
					updatedAt: new Date(NOW.getTime() + 2),
				},
				{
					code: "lehena",
					destination: "https://example.com/",
					title: "Lehena",
					source: undefined,
					medium: undefined,
					campaign: undefined,
					status: "active",
					createdAt: new Date(NOW.getTime() + 1),
					updatedAt: new Date(NOW.getTime() + 1),
				},
			],
			total: 2,
			next: undefined,
		});
	});

	it("answers 50 links at a time, with a cursor to the next page and the total", async () => {
		const { create, list } = setup();
		await create(
			...Array.from({ length: 120 }, (_, index) => ({
				destination: "example.com",
				code: `esteka-${String(index).padStart(3, "0")}`,
			})),
		);

		const first = await list();
		const second = await list({ after: first.next });
		const third = await list({ after: second.next });

		expect([first, second, third].map(({ links }) => links.length)).toStrictEqual([50, 50, 20]);
		expect([first, second, third].map(({ total }) => total)).toStrictEqual([120, 120, 120]);
		expect(first.links[0]?.code).toBe("esteka-119");
		expect(second.links[0]?.code).toBe("esteka-069");
		expect(third.links.at(-1)?.code).toBe("esteka-000");
		expect(third.next).toBeUndefined();
	});

	it("answers no cursor when the last page is exactly full", async () => {
		const { create, list } = setup();
		await create(
			...Array.from({ length: 50 }, (_, index) => ({
				destination: "example.com",
				code: `esteka-${String(index).padStart(3, "0")}`,
			})),
		);

		expect((await list()).next).toBeUndefined();
	});

	it("keeps paging from where it was when the link the cursor names was deleted", async () => {
		const { create, list, links } = setup();
		await create(
			...Array.from({ length: 51 }, (_, index) => ({
				destination: "example.com",
				code: `esteka-${String(index).padStart(3, "0")}`,
			})),
		);
		const first = await list();
		const cursor = String(first.next);
		await links.delete(cursor);

		expect(links.all.map(({ id }) => id)).not.toContain(cursor);
		expect((await list({ after: cursor })).links.map(({ code }) => code)).toStrictEqual([
			"esteka-000",
		]);
	});

	it("keeps the links whose title, destination or code holds the search, ignoring case, and counts them", async () => {
		const { create, list, codes } = setup();
		await create(
			{ destination: "https://example.com/", code: "tituluan", title: "Gabonetako Denda" },
			{ destination: "https://denda.example/", code: "helburuan" },
			{ destination: "https://example.org/", code: "dendan" },
			{ destination: "https://example.net/", code: "inon-ez", source: "denda" },
		);

		expect(await codes({ search: "  DENDA " })).toStrictEqual([
			"dendan",
			"helburuan",
			"tituluan",
		]);
		expect((await list({ search: "denda" })).total).toBe(3);
		expect(await codes({ search: "" })).toHaveLength(4);
	});

	it("lists only the links with the codes it is given, searched and paged as every list", async () => {
		const { create, list, codes } = setup();
		await create(
			{ destination: "https://example.com/", code: "lehena", title: "Azoka" },
			{ destination: "https://example.org/", code: "bigarrena", title: "Azoka" },
			{ destination: "https://example.net/", code: "hirugarrena", title: "Beste bat" },
		);

		expect(await codes({ codes: ["lehena", "hirugarrena"] })).toStrictEqual([
			"hirugarrena",
			"lehena",
		]);
		expect(await codes({ codes: ["lehena", "hirugarrena"], search: "azoka" })).toStrictEqual([
			"lehena",
		]);
		expect((await list({ codes: ["lehena", "hirugarrena"] })).total).toBe(2);
		expect(await codes({ codes: [] })).toStrictEqual([]);
	});
});
