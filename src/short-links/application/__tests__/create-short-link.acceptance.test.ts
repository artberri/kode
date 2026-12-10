import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import type { CreateShortLinkInput } from "../create-short-link";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const { createShortLink } = shortLinkUseCases(dependencies);
	const create = async (input: Omit<CreateShortLinkInput, "accountId">) =>
		await createShortLink.execute({ accountId: ACCOUNT_ID, ...input });
	return { ...dependencies, create };
}

describe("createShortLink", () => {
	it("creates an active link with a random code from only a destination, and writes its redirect entry", async () => {
		const { create, links, directory, random } = setup();
		random.willDraw("abc234");

		expect(await create({ destination: "https://example.com/" })).toStrictEqual({
			status: "created",
			code: "abc234",
		});

		const [link] = links.all;
		expect(links.all).toHaveLength(1);
		expect(link).toMatchObject({
			accountId: ACCOUNT_ID,
			code: "abc234",
			destination: "https://example.com/",
			title: undefined,
			campaign: { source: undefined, medium: undefined, campaign: undefined },
			status: "active",
			createdAt: NOW,
			updatedAt: NOW,
		});
		expect(Object.fromEntries(directory.entries)).toStrictEqual({
			abc234: {
				destination: "https://example.com/",
				status: "active",
				shortLinkId: link?.id,
			},
		});
	});

	it("keeps the destination as the URL parser normalises it", async () => {
		const { create, links } = setup();

		await create({ destination: "  Bürger.Example/Path  " });

		expect(links.all[0]?.destination).toBe("https://xn--brger-kva.example/Path");
	});

	it.each([
		["ftp://example.com/", "unsupported-scheme"],
		["not a destination", "invalid-destination"],
		["https://kode.eus/k/abc234", "loop"],
		[`https://example.com/${"a".repeat(2048)}`, "too-long"],
	])("refuses %s as %s, and stores nothing", async (destination, reason) => {
		const { create, links, directory } = setup();

		expect(await create({ destination })).toStrictEqual({
			status: "invalid",
			field: "destination",
			reason,
		});
		expect(links.all).toStrictEqual([]);
		expect(directory.entries.size).toBe(0);
	});

	it("uses a chosen code that is valid and free, in lowercase", async () => {
		const { create, links, directory } = setup();

		expect(await create({ destination: "example.com", code: " Gure-Denda " })).toStrictEqual({
			status: "created",
			code: "gure-denda",
		});
		expect(links.all[0]?.code).toBe("gure-denda");
		expect(directory.entries.has("gure-denda")).toBe(true);
	});

	it("draws a random code when the chosen one is left empty", async () => {
		const { create, random } = setup();
		random.willDraw("abc234");

		expect(await create({ destination: "example.com", code: "  " })).toStrictEqual({
			status: "created",
			code: "abc234",
		});
	});

	it.each([
		["abc", "too-short"],
		["gure denda", "invalid-characters"],
		["-gure", "bad-hyphen"],
		["salatu", "reserved"],
		["a".repeat(31), "too-long"],
	])("refuses the chosen code %s as %s", async (code, reason) => {
		const { create, links } = setup();

		expect(await create({ destination: "example.com", code })).toStrictEqual({
			status: "invalid",
			field: "code",
			reason,
		});
		expect(links.all).toStrictEqual([]);
	});

	it("refuses a chosen code another link holds", async () => {
		const { create, links } = setup();
		await create({ destination: "example.com", code: "gure-denda" });

		expect(await create({ destination: "example.org", code: "GURE-DENDA" })).toStrictEqual({
			status: "invalid",
			field: "code",
			reason: "code-taken",
		});
		expect(links.all).toHaveLength(1);
	});

	it("refuses a chosen code a deleted link held: a code is never reused", async () => {
		const { create, links } = setup();
		await create({ destination: "example.com", code: "gure-denda" });
		const [id = ""] = links.all.map((link) => link.id);
		await links.delete(id);

		expect(await create({ destination: "example.org", code: "gure-denda" })).toStrictEqual({
			status: "invalid",
			field: "code",
			reason: "code-taken",
		});
	});

	it("draws a new code without an error when the code the form proposed was taken meanwhile", async () => {
		const { create, random } = setup();
		await create({ destination: "example.com", code: "abc234" });
		random.willDraw("xyz789");

		expect(
			await create({ destination: "example.org", code: "abc234", proposedCode: "abc234" }),
		).toStrictEqual({ status: "created", code: "xyz789" });
	});

	it("refuses a taken code that isn't the one the form proposed", async () => {
		const { create } = setup();
		await create({ destination: "example.com", code: "gure-denda" });

		expect(
			await create({
				destination: "example.org",
				code: "gure-denda",
				proposedCode: "abc234",
			}),
		).toStrictEqual({ status: "invalid", field: "code", reason: "code-taken" });
	});

	it("draws a random code again when it collides, up to 5 times", async () => {
		const { create, random } = setup();
		const taken = ["abc222", "abc223", "abc224", "abc225", "abc226"];
		await Promise.all(
			taken.map(async (code) => await create({ destination: "example.com", code })),
		);
		random.willDraw(...taken, "abc227");

		expect(await create({ destination: "example.org" })).toStrictEqual({
			status: "created",
			code: "abc227",
		});
	});

	it("fails as an error when the random code still collides after 5 draws again, and stores nothing", async () => {
		const { create, random, links, logger } = setup();
		const taken = ["abc222", "abc223", "abc224", "abc225", "abc226", "abc227"];
		await Promise.all(
			taken.map(async (code) => await create({ destination: "example.com", code })),
		);
		random.willDraw(...taken, "abc228");

		await expect(create({ destination: "example.org" })).rejects.toThrow(Error);
		expect(links.all).toHaveLength(taken.length);
		expect(logger.entries.at(-1)).toStrictEqual({
			event: "short_links.create_short_link",
			outcome: "error",
			durationMs: 0,
			reason: "Error",
		});
	});

	it("keeps a title, trimmed, and refuses one over 100 characters", async () => {
		const { create, links } = setup();

		await create({ destination: "example.com", title: "  Gabonetako kanpaina  " });
		await create({ destination: "example.com", title: "   " });

		expect(links.all.map(({ title }) => title)).toStrictEqual([
			"Gabonetako kanpaina",
			undefined,
		]);
		expect(await create({ destination: "example.com", title: "a".repeat(101) })).toStrictEqual({
			status: "invalid",
			field: "title",
			reason: "title-too-long",
		});
	});

	it("keeps the campaign apart and adds it to the redirect entry's destination", async () => {
		const { create, links, directory, random } = setup();
		random.willDraw("abc234");

		await create({
			destination: "https://example.com/?utm_source=old&a=1#top",
			source: " newsletter ",
			medium: "email",
			campaign: "",
		});

		expect(links.all[0]).toMatchObject({
			destination: "https://example.com/?utm_source=old&a=1#top",
			campaign: { source: "newsletter", medium: "email", campaign: undefined },
		});
		expect(directory.entries.get("abc234")?.destination).toBe(
			"https://example.com/?a=1&utm_source=newsletter&utm_medium=email#top",
		);
	});

	it("refuses a campaign field over 100 characters, naming it", async () => {
		const { create } = setup();

		expect(await create({ destination: "example.com", medium: "a".repeat(101) })).toStrictEqual(
			{
				status: "invalid",
				field: "medium",
				reason: "campaign-too-long",
			},
		);
	});

	it("fails when the redirect entry can't be written, deleting the new link and keeping its code taken", async () => {
		const { create, links, directory } = setup();
		directory.failNextWrite();

		await expect(create({ destination: "example.com", code: "gure-denda" })).rejects.toThrow(
			Error,
		);

		expect(links.all).toStrictEqual([]);
		expect(directory.entries.size).toBe(0);
		expect(await create({ destination: "example.com", code: "gure-denda" })).toStrictEqual({
			status: "invalid",
			field: "code",
			reason: "code-taken",
		});
	});

	it("logs its outcome, and neither the destination, the title, the campaign nor the code", async () => {
		const { create, logger, random } = setup();
		random.willDraw("abc234");

		await create({
			destination: "https://example.com/secret-path",
			title: "Gabonak",
			source: "newsletter",
			medium: "email",
			campaign: "udazkena",
		});
		await create({ destination: "example.com", code: "gure-denda", title: "a".repeat(101) });

		expect(logger.entries).toStrictEqual([
			{ event: "short_links.create_short_link", outcome: "created", durationMs: 0 },
			{ event: "short_links.create_short_link", outcome: "invalid", durationMs: 0 },
		]);
		const logged = JSON.stringify(logger.entries);
		for (const secret of [
			"example",
			"Gabonak",
			"newsletter",
			"email",
			"udazkena",
			"abc234",
			"gure-denda",
		]) {
			expect(logged).not.toContain(secret);
		}
	});
});
