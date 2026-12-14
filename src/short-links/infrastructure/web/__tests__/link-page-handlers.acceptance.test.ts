import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../__testing__/dependencies";
import { shortLinkUseCases } from "../../__testing__/use-cases";
import { LINK_CODE_FIELD, type ShortLinkRequest } from "../link-list-handlers";
import {
	handleCreate,
	handleDelete,
	handleEdit,
	LINK_FORM_FIELDS,
	type ShortLinkFormValues,
} from "../link-page-handlers";

const NOW = new Date("2026-12-14T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";
const APP_HOST = "app.kode.eus";

/** The request as the app host's Server Action sees it, or one from another site. */
function request(origin = `https://${APP_HOST}`): ShortLinkRequest {
	const values: Readonly<Record<string, string>> = { origin, host: APP_HOST };
	return {
		accountId: ACCOUNT_ID,
		headers: { get: (name: string) => values[name.toLowerCase()] ?? null },
		appHost: APP_HOST,
	};
}

const EMPTY: ShortLinkFormValues = {
	destination: "",
	code: "",
	title: "",
	source: "",
	medium: "",
	campaign: "",
};

const VALUE_KEYS = ["destination", "code", "title", "source", "medium", "campaign"] as const;

/** The full form as posted: every field, the proposed code and, to edit, the link's code. */
function form(values: Partial<ShortLinkFormValues>, extra: Readonly<Record<string, string>> = {}) {
	const data = new FormData();
	const all = { ...EMPTY, ...values };
	for (const key of VALUE_KEYS) {
		data.set(LINK_FORM_FIELDS[key], all[key]);
	}
	for (const [name, value] of Object.entries(extra)) {
		data.set(name, value);
	}
	return data;
}

function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	const create = async (
		values: Partial<ShortLinkFormValues>,
		{ proposed = "", origin }: { proposed?: string; origin?: string } = {},
	) =>
		await handleCreate(
			useCases.createShortLink,
			form(values, { [LINK_FORM_FIELDS.proposedCode]: proposed }),
			request(origin),
		);
	const edit = async (code: string, values: Partial<ShortLinkFormValues>, origin?: string) =>
		await handleEdit(
			useCases.editShortLink,
			form(values, { [LINK_CODE_FIELD]: code }),
			request(origin),
		);
	const remove = async (code: string, origin?: string) => {
		const data = new FormData();
		data.set(LINK_CODE_FIELD, code);
		return await handleDelete(useCases.deleteShortLink, data, request(origin));
	};
	const linkOf = async (code: string) => {
		const result = await useCases.getShortLink.execute({ accountId: ACCOUNT_ID, code });
		return result.status === "found" ? result.link : undefined;
	};
	const createFor = async (accountId: string, code: string) => {
		await useCases.createShortLink.execute({ accountId, destination: "example.com", code });
	};
	return { ...dependencies, create, edit, remove, linkOf, createFor };
}

describe("the link page's handlers", () => {
	describe("creating a link with the full form", () => {
		it("creates the account's link under the code typed, with its title and campaign, and opens its page", async () => {
			const { create, linkOf } = setup();

			const answer = await create({
				destination: "adibidea.eus/kontzertuak",
				code: " Udaberria ",
				title: "Udaberriko kontzertua",
				source: "instagram",
				medium: "bio",
				campaign: "udaberria",
			});

			expect(answer).toStrictEqual({
				status: "created",
				redirectTo: "/laburdurak/udaberria?sortuta=1",
			});
			expect(await linkOf("udaberria")).toMatchObject({
				destination: "https://adibidea.eus/kontzertuak",
				title: "Udaberriko kontzertua",
				source: "instagram",
				medium: "bio",
				campaign: "udaberria",
				status: "active",
			});
		});

		it("draws another code when the proposed one was taken meanwhile and nobody changed it", async () => {
			const { create, createFor, random } = setup();
			await createFor(OTHER_ACCOUNT_ID, "m4k8tq");
			random.willDraw("abc234");

			const answer = await create(
				{ destination: "adibidea.eus", code: "m4k8tq" },
				{ proposed: "m4k8tq" },
			);

			expect(answer).toStrictEqual({
				status: "created",
				redirectTo: "/laburdurak/abc234?sortuta=1",
			});
		});

		it("draws a random code when the code field is left empty", async () => {
			const { create, random } = setup();
			random.willDraw("abc234");

			expect(await create({ destination: "adibidea.eus" })).toStrictEqual({
				status: "created",
				redirectTo: "/laburdurak/abc234?sortuta=1",
			});
		});

		const typed: ShortLinkFormValues = {
			destination: "adibidea.eus",
			code: "gure-denda",
			title: "Denda",
			source: "",
			medium: "",
			campaign: "",
		};

		it.each([
			["destination", "invalid-destination", { destination: "ez da helbide bat" }],
			["destination", "unsupported-scheme", { destination: "ftp://example.com" }],
			["destination", "too-long", { destination: `https://example.com/${"a".repeat(2048)}` }],
			["destination", "loop", { destination: "https://kode.eus/k/abc234" }],
			["code", "too-short", { code: "abc" }],
			["code", "too-long", { code: "a".repeat(31) }],
			["code", "invalid-characters", { code: "gure_denda" }],
			["code", "bad-hyphen", { code: "-denda" }],
			["code", "reserved", { code: "salatu" }],
			["title", "title-too-long", { title: "a".repeat(101) }],
			["source", "campaign-too-long", { source: "a".repeat(101) }],
			["medium", "campaign-too-long", { medium: "a".repeat(101) }],
			["campaign", "campaign-too-long", { campaign: "a".repeat(101) }],
		])(
			"refuses the %s as %s, and gives back everything typed",
			async (field, reason, values: Partial<ShortLinkFormValues>) => {
				const { create, links } = setup();

				expect(await create({ ...typed, ...values })).toStrictEqual({
					status: "invalid",
					field,
					reason,
					values: { ...typed, ...values },
				});
				expect(links.all).toStrictEqual([]);
			},
		);

		it("says a code another link holds is taken", async () => {
			const { create, createFor } = setup();
			await createFor(OTHER_ACCOUNT_ID, "gure-denda");

			expect(await create(typed)).toStrictEqual({
				status: "invalid",
				field: "code",
				reason: "code-taken",
				values: typed,
			});
		});

		it("refuses a post from another site, and creates nothing", async () => {
			const { create, links } = setup();

			expect(await create(typed, { origin: "https://evil.example" })).toStrictEqual({
				status: "refused",
				values: typed,
			});
			expect(links.all).toStrictEqual([]);
		});
	});

	describe("editing a link on its page", () => {
		it("changes where the account's link leads, its title and campaign, and says it saved", async () => {
			const { createFor, edit, linkOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			const answer = await edit("gure-denda", {
				destination: "adibidea.eus/berria",
				title: "Denda berria",
				campaign: "udaberria",
			});

			expect(answer).toStrictEqual({
				status: "edited",
				redirectTo: "/laburdurak/gure-denda?gordeta=1",
			});
			expect(await linkOf("gure-denda")).toMatchObject({
				destination: "https://adibidea.eus/berria",
				title: "Denda berria",
				campaign: "udaberria",
			});
		});

		it("refuses a destination, and gives back what was typed", async () => {
			const { createFor, edit, linkOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			expect(
				await edit("gure-denda", { destination: "https://kode.eus/k/abc234" }),
			).toStrictEqual({
				status: "invalid",
				field: "destination",
				reason: "loop",
				values: { ...EMPTY, code: "gure-denda", destination: "https://kode.eus/k/abc234" },
			});
			expect(await linkOf("gure-denda")).toMatchObject({
				destination: "https://example.com/",
			});
		});

		it("sends another account's link, or an unknown code, to the page that isn't found", async () => {
			const { createFor, edit } = setup();
			await createFor(OTHER_ACCOUNT_ID, "bestearena");

			expect(await edit("bestearena", { destination: "adibidea.eus" })).toStrictEqual({
				status: "not-found",
				redirectTo: "/laburdurak/bestearena",
			});
			expect(await edit("ez/dago", { destination: "adibidea.eus" })).toStrictEqual({
				status: "not-found",
				redirectTo: "/laburdurak/ez%2Fdago",
			});
		});

		it("refuses a post from another site, and changes nothing", async () => {
			const { createFor, edit, linkOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			expect(
				await edit("gure-denda", { destination: "adibidea.eus" }, "https://evil.example"),
			).toMatchObject({ status: "refused" });
			expect(await linkOf("gure-denda")).toMatchObject({
				destination: "https://example.com/",
			});
		});
	});

	describe("deleting a link", () => {
		it("deletes the account's link and goes back to the list, which says so", async () => {
			const { createFor, remove, linkOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			expect(await remove("gure-denda")).toStrictEqual({
				status: "deleted",
				redirectTo: "/laburdurak?ezabatuta=1",
			});
			expect(await linkOf("gure-denda")).toBeUndefined();
		});

		it("goes back to the list, deleting nothing, for another account's link", async () => {
			const { createFor, remove, links } = setup();
			await createFor(OTHER_ACCOUNT_ID, "bestearena");

			expect(await remove("bestearena")).toStrictEqual({
				status: "not-found",
				redirectTo: "/laburdurak",
			});
			expect(links.all).toHaveLength(1);
		});

		it("refuses a post from another site, and deletes nothing", async () => {
			const { createFor, remove, linkOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			expect(await remove("gure-denda", "https://evil.example")).toStrictEqual({
				status: "refused",
			});
			expect(await linkOf("gure-denda")).toBeDefined();
		});
	});
});
