import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import { redirectEntryOf } from "../redirect-directory";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const LATER = new Date(NOW.getTime() + 60_000);
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";

async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	await useCases.createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/",
		code: "gure-denda",
	});
	dependencies.logger.entries.length = 0;
	dependencies.clock.advance(60_000);
	const pause = async (accountId = ACCOUNT_ID, code = "gure-denda") =>
		await useCases.pauseShortLink.execute({ accountId, code });
	return { ...dependencies, pause };
}

/** The link `gure-denda`, blocked as the nightly re-check does: saved, with its redirect entry. */
async function block({
	links,
	directory,
}: Pick<Awaited<ReturnType<typeof setup>>, "links" | "directory">) {
	const blocked = links.all[0]?.block(new Date(NOW.getTime() + 30_000));
	if (blocked === undefined) {
		throw new Error("No link to block");
	}
	await links.save(blocked);
	await directory.put(blocked.code, redirectEntryOf(blocked));
}

describe("pauseShortLink", () => {
	it("pauses the owner's active link, and its redirect entry follows", async () => {
		const { pause, links, directory } = await setup();

		expect(await pause()).toStrictEqual({ status: "paused" });

		expect(links.all[0]).toMatchObject({ status: "paused", createdAt: NOW, updatedAt: LATER });
		expect(directory.entries.get("gure-denda")).toStrictEqual({
			destination: "https://example.com/",
			status: "paused",
			shortLinkId: links.all[0]?.id,
		});
	});

	it("changes nothing and succeeds when the link is paused already", async () => {
		const { pause, links, directory } = await setup();
		await pause();
		const before = { links: links.all, entries: new Map(directory.entries) };
		directory.failNextWrite();

		expect(await pause()).toStrictEqual({ status: "paused" });
		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
	});

	it.each([
		["another account's link", OTHER_ACCOUNT_ID, "gure-denda"],
		["a code no link has", ACCOUNT_ID, "beste-bat"],
		["a code that can't be one", ACCOUNT_ID, "a b"],
	])("answers not-found for %s, and changes nothing", async (_, accountId, code) => {
		const { pause, links, directory } = await setup();
		const before = { links: links.all, entries: new Map(directory.entries) };

		expect(await pause(accountId, code)).toStrictEqual({ status: "not-found" });
		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
	});

	it("fails when the redirect entry can't be written, and restores the link as it was", async () => {
		const { pause, links, directory } = await setup();
		const before = { links: links.all, entries: new Map(directory.entries) };
		directory.failNextWrite();

		await expect(pause()).rejects.toThrow(Error);

		expect(links.all).toStrictEqual(before.links);
		expect(directory.entries).toStrictEqual(before.entries);
	});

	it("logs its outcome, and not the code", async () => {
		const { pause, logger } = await setup();

		await pause();
		await pause(OTHER_ACCOUNT_ID);

		expect(logger.entries).toStrictEqual([
			{ event: "short_links.pause_short_link", outcome: "paused", durationMs: 0 },
			{ event: "short_links.pause_short_link", outcome: "not-found", durationMs: 0 },
		]);
		expect(JSON.stringify(logger.entries)).not.toContain("gure-denda");
	});

	it("answers blocked for a blocked link, and changes nothing", async () => {
		const dependencies = await setup();
		await block(dependencies);
		const before = {
			links: dependencies.links.all,
			entries: new Map(dependencies.directory.entries),
		};
		dependencies.directory.failNextWrite();

		expect(await dependencies.pause()).toStrictEqual({ status: "blocked" });

		expect(dependencies.links.all).toStrictEqual(before.links);
		expect(dependencies.directory.entries).toStrictEqual(before.entries);
		expect(dependencies.links.all[0]?.status).toBe("blocked");
	});
});
