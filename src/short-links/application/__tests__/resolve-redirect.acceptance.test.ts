import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import { redirectEntryOf } from "../redirect-directory";
import { ResolveRedirect } from "../resolve-redirect";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

/** An active link, `abc234`, with a campaign, and a paused one, `gure-denda`. */
async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	dependencies.random.willDraw("abc234");
	await useCases.createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/azoka?x=1",
		source: "newsletter",
	});
	await useCases.createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.org/",
		code: "gure-denda",
	});
	await useCases.pauseShortLink.execute({ accountId: ACCOUNT_ID, code: "gure-denda" });
	const resolve = async (path: string) =>
		await new ResolveRedirect(dependencies.directory).execute({ path });
	return { ...dependencies, resolve };
}

const ACTIVE_DESTINATION = "https://example.com/azoka?x=1&utm_source=newsletter";

describe("resolveRedirect", () => {
	it.each(["/k/abc234", "/q/abc234", "/K/ABC234", "/Q/ABC234", "/k/abc234/", "/q/AbC234/"])(
		"redirects %s to the active link's destination, campaign included",
		async (path) => {
			const { resolve, links } = await setup();

			expect(await resolve(path)).toStrictEqual({
				status: "redirect",
				location: ACTIVE_DESTINATION,
				shortLinkId: links.all.find((link) => link.code === "abc234")?.id,
			});
		},
	);

	it("answers a paused link as paused, with its code", async () => {
		const { resolve } = await setup();

		expect(await resolve("/Q/GURE-DENDA")).toStrictEqual({
			status: "paused",
			code: "gure-denda",
		});
	});

	it("answers not-found for a link deleted since", async () => {
		const { resolve, ...dependencies } = await setup();
		await shortLinkUseCases(dependencies).deleteShortLink.execute({
			accountId: ACCOUNT_ID,
			code: "abc234",
		});

		expect(await resolve("/k/abc234")).toStrictEqual({ status: "not-found" });
	});

	it.each([
		["a code no link has", "/k/zzz999"],
		["no code", "/k/"],
		["no code and no slash", "/k"],
		["another segment after the code", "/k/abc234/more"],
		["two slashes after the code", "/k/abc234//"],
		["a prefix that isn't k or q", "/p/abc234"],
		["a path outside the prefixes", "/abc234"],
		["characters a code never has", "/k/abc%20234"],
		["a code longer than any code", `/k/${"a".repeat(31)}`],
	])("answers not-found for %s", async (_, path) => {
		const { resolve } = await setup();

		expect(await resolve(path)).toStrictEqual({ status: "not-found" });
	});

	it("answers a blocked link as blocked, with its code", async () => {
		const { resolve, links, directory } = await setup();
		for (const link of links.all.filter((stored) => stored.code === "abc234")) {
			const blocked = link.block(NOW);
			// oxlint-disable-next-line no-await-in-loop -- the one link
			await directory.put(blocked.code, redirectEntryOf(blocked));
		}

		expect(await resolve("/K/ABC234")).toStrictEqual({ status: "blocked", code: "abc234" });
	});
});
