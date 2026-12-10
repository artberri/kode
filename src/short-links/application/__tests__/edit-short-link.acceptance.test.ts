import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import type { EditShortLinkInput } from "../edit-short-link";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";

async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const { createShortLink, editShortLink, pauseShortLink } = shortLinkUseCases(dependencies);
	await createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/",
		code: "gure-denda",
		title: "Denda",
		source: "newsletter",
	});
	dependencies.logger.entries.length = 0;
	dependencies.clock.advance(60_000);
	const edit = async (input: Omit<EditShortLinkInput, "accountId" | "code">) =>
		await editShortLink.execute({ accountId: ACCOUNT_ID, code: "gure-denda", ...input });
	return { ...dependencies, editShortLink, pauseShortLink, edit };
}

describe("editShortLink", () => {
	it("changes the destination, title and campaign, keeps the code, and rewrites the redirect entry", async () => {
		const { edit, links, directory } = await setup();

		expect(
			await edit({
				destination: "example.org/berria",
				title: " Denda berria ",
				medium: "email",
			}),
		).toStrictEqual({ status: "edited", code: "gure-denda" });

		const [link] = links.all;
		expect(links.all).toHaveLength(1);
		expect(link).toMatchObject({
			code: "gure-denda",
			destination: "https://example.org/berria",
			title: "Denda berria",
			campaign: { source: undefined, medium: "email", campaign: undefined },
			status: "active",
			createdAt: NOW,
			updatedAt: new Date(NOW.getTime() + 60_000),
		});
		expect(Object.fromEntries(directory.entries)).toStrictEqual({
			"gure-denda": {
				destination: "https://example.org/berria?utm_medium=email",
				status: "active",
				shortLinkId: link?.id,
			},
		});
	});

	it("finds the link by its code in any case", async () => {
		const { editShortLink } = await setup();

		expect(
			await editShortLink.execute({
				accountId: ACCOUNT_ID,
				code: "Gure-Denda",
				destination: "example.org",
			}),
		).toStrictEqual({ status: "edited", code: "gure-denda" });
	});

	it("keeps a paused link paused, and its redirect entry too", async () => {
		const { edit, pauseShortLink, links, directory } = await setup();
		await pauseShortLink.execute({ accountId: ACCOUNT_ID, code: "gure-denda" });

		await edit({ destination: "example.org" });

		expect(links.all[0]?.status).toBe("paused");
		expect(directory.entries.get("gure-denda")?.status).toBe("paused");
	});

	it.each([
		[{ destination: "ftp://example.com/" }, "destination", "unsupported-scheme"],
		[{ destination: "https://kode.eus/q/gure-denda" }, "destination", "loop"],
		[{ destination: "example.org", title: "a".repeat(101) }, "title", "title-too-long"],
		[
			{ destination: "example.org", campaign: "a".repeat(101) },
			"campaign",
			"campaign-too-long",
		],
	] as const)("refuses %o, naming %s, and changes nothing", async (input, field, reason) => {
		const { edit, links, directory } = await setup();
		const before = { links: links.all, entries: new Map(directory.entries) };

		expect(await edit(input)).toStrictEqual({ status: "invalid", field, reason });
		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
	});

	it.each([
		["another account's link", OTHER_ACCOUNT_ID, "gure-denda"],
		["a code no link has", ACCOUNT_ID, "beste-bat"],
		["a code that can't be one", ACCOUNT_ID, "a b"],
	])("answers not-found for %s, and changes nothing", async (_, accountId, code) => {
		const { editShortLink, links, directory } = await setup();
		const before = { links: links.all, entries: new Map(directory.entries) };

		expect(
			await editShortLink.execute({ accountId, code, destination: "example.org" }),
		).toStrictEqual({ status: "not-found" });
		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
	});

	it("fails when the redirect entry can't be written, and restores the link as it was", async () => {
		const { edit, links, directory } = await setup();
		const before = { links: links.all, entries: new Map(directory.entries) };
		directory.failNextWrite();

		await expect(edit({ destination: "example.org" })).rejects.toThrow(Error);

		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
	});

	it("logs its outcome, and neither the destination, the title, the campaign nor the code", async () => {
		const { edit, editShortLink, logger } = await setup();

		await edit({
			destination: "https://example.org/secret-path",
			title: "Gabonak",
			source: "udazkena",
		});
		await edit({ destination: "example.org", title: "a".repeat(101) });
		await editShortLink.execute({
			accountId: OTHER_ACCOUNT_ID,
			code: "gure-denda",
			destination: "example.org",
		});

		expect(logger.entries).toStrictEqual([
			{ event: "short_links.edit_short_link", outcome: "edited", durationMs: 0 },
			{ event: "short_links.edit_short_link", outcome: "invalid", durationMs: 0 },
			{ event: "short_links.edit_short_link", outcome: "not-found", durationMs: 0 },
		]);
		const logged = JSON.stringify(logger.entries);
		for (const secret of ["example", "Gabonak", "udazkena", "gure-denda"]) {
			expect(logged).not.toContain(secret);
		}
	});
});
