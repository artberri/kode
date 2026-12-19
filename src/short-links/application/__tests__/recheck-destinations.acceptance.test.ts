import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { newShortLink } from "../../infrastructure/__testing__/fixtures";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import { BLOCKLIST_MAX_AGE_MS } from "../recheck-destinations";
import { redirectEntryOf } from "../redirect-directory";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const INPUT = { limit: 5000, batchSize: 500 };

/** Links created and checked at `NOW`, then a night: the import runs, and the re-check is a minute later. */
function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	/** A link stored with its redirect entry, as creating it does, checked when it was made unless `never`. */
	async function store(
		code: string,
		destination: string,
		options: { never?: boolean; at?: Date } = {},
	) {
		const link = newShortLink({
			accountId: ACCOUNT_ID,
			code,
			destination,
			now: options.at ?? NOW,
		});
		const stored = options.never === true ? link : link.checked(options.at ?? NOW);
		await dependencies.links.save(stored);
		await dependencies.directory.put(stored.code, redirectEntryOf(stored));
		return stored;
	}
	/** The import ran `ago` ms before now: its feed's last import. */
	async function imported(at: Date) {
		await dependencies.blocklist.replace("cert-pl", { added: [], removed: [] }, at);
	}
	dependencies.clock.advance(DAY_MS + 60_000);
	const importedAt = new Date(NOW.getTime() + DAY_MS);
	const recheck = async (input = INPUT) => await useCases.recheckDestinations.execute(input);
	return { ...dependencies, ...useCases, store, importedAt, importedFn: imported, recheck };
}

describe("recheckDestinations", () => {
	it("blocks the listed links, records the check of the clean ones, and leaves the fresh ones alone", async () => {
		const { store, links, directory, checker, importedFn, importedAt, recheck, clock } =
			setup();
		const listed = await store("listed-1", "https://evil.example/x");
		const clean = await store("clean-1", "https://example.com/");
		const never = await store("never-1", "https://example.org/", { never: true });
		const fresh = await store("fresh-1", "https://evil.example/y", {
			at: new Date(importedAt.getTime() + 1000),
		});
		checker.listDomain("evil.example");
		await importedFn(importedAt);

		expect(await recheck()).toStrictEqual({ status: "rechecked", count: 3, blocked: 1 });

		const byCode = (code: string) => links.all.find((link) => link.code === code);
		expect(byCode("listed-1")).toMatchObject({
			status: "blocked",
			checkedAt: clock.now(),
			updatedAt: clock.now(),
			destination: listed.destination,
		});
		expect(directory.entries.get("listed-1")).toMatchObject({ status: "blocked" });
		expect(byCode("clean-1")).toStrictEqual(clean.checked(clock.now()));
		expect(byCode("never-1")).toStrictEqual(never.checked(clock.now()));
		expect(directory.entries.get("clean-1")).toMatchObject({ status: "active" });
		expect(byCode("fresh-1")).toStrictEqual(fresh);
		expect(directory.entries.get("fresh-1")).toMatchObject({ status: "active" });
	});

	it("blocks a paused link too", async () => {
		const {
			store,
			links,
			directory,
			checker,
			importedFn,
			importedAt,
			recheck,
			pauseShortLink,
		} = setup();
		await store("paused-1", "https://evil.example/path");
		await pauseShortLink.execute({ accountId: ACCOUNT_ID, code: "paused-1" });
		checker.listUrl("evil.example", "/path");
		await importedFn(importedAt);

		expect(await recheck()).toStrictEqual({ status: "rechecked", count: 1, blocked: 1 });

		expect(links.all[0]?.status).toBe("blocked");
		expect(directory.entries.get("paused-1")).toMatchObject({ status: "blocked" });
	});

	it("checks the links in batches, the never-checked first and then the oldest check, up to its limit", async () => {
		const { store, checker, links, importedFn, importedAt, recheck } = setup();
		await store("old-3", "https://example.com/3", {
			at: new Date(NOW.getTime() + 3 * HOUR_MS),
		});
		await store("old-1", "https://example.com/1", {
			at: new Date(NOW.getTime() + 1 * HOUR_MS),
		});
		await store("old-2", "https://example.com/2", {
			at: new Date(NOW.getTime() + 2 * HOUR_MS),
		});
		await store("never-1", "https://example.com/n", { never: true });
		await importedFn(importedAt);

		expect(await recheck({ limit: 3, batchSize: 2 })).toStrictEqual({
			status: "rechecked",
			count: 3,
			blocked: 0,
		});

		expect(checker.asked).toStrictEqual([
			["https://example.com/n", "https://example.com/1"],
			["https://example.com/2"],
		]);
		expect(links.all.find(({ code }) => code === "old-3")?.checkedAt).toStrictEqual(
			new Date(NOW.getTime() + 3 * HOUR_MS),
		);
	});

	it("doesn't check a blocked link again, nor unblock it", async () => {
		const { store, links, checker, importedFn, importedAt, recheck } = setup();
		const link = await store("blocked-1", "https://example.com/");
		await links.save(link.block(NOW));
		await importedFn(importedAt);

		expect(await recheck()).toStrictEqual({ status: "rechecked", count: 0, blocked: 0 });

		expect(checker.asked).toHaveLength(0);
		expect(links.all[0]?.status).toBe("blocked");
	});

	it("does nothing, and says so, when no import has ever run", async () => {
		const { store, checker, links, recheck, logger } = setup();
		const link = await store("never-1", "https://evil.example/", { never: true });
		checker.listDomain("evil.example");

		expect(await recheck()).toStrictEqual({ status: "no-blocklist" });

		expect(links.all).toStrictEqual([link]);
		expect(checker.asked).toHaveLength(0);
		expect(logger.entries).toStrictEqual([
			{ event: "short_links.recheck_destinations", outcome: "no-blocklist", durationMs: 0 },
		]);
	});

	it("does nothing when every feed failed tonight, so the latest import is a night old", async () => {
		const { store, checker, links, importedFn, recheck, clock } = setup();
		const link = await store("never-1", "https://evil.example/", { never: true });
		checker.listDomain("evil.example");
		await importedFn(new Date(clock.now().getTime() - BLOCKLIST_MAX_AGE_MS - 1));

		expect(await recheck()).toStrictEqual({ status: "no-blocklist" });
		expect(links.all).toStrictEqual([link]);
	});

	it("uses the latest import of any feed", async () => {
		const { store, blocklist, importedFn, importedAt, recheck, clock } = setup();
		await store("never-1", "https://example.com/", { never: true });
		await importedFn(new Date(clock.now().getTime() - 3 * DAY_MS));
		await blocklist.replace("phishunt", { added: [], removed: [] }, importedAt);

		expect(await recheck()).toStrictEqual({ status: "rechecked", count: 1, blocked: 0 });
	});

	it("fails when a redirect entry can't be written, leaving that link due and as it was", async () => {
		const { store, links, directory, checker, importedFn, importedAt, recheck } = setup();
		const listed = await store("listed-1", "https://evil.example/x");
		checker.listDomain("evil.example");
		await importedFn(importedAt);
		directory.failNextWrite();

		await expect(recheck()).rejects.toThrow(Error);

		expect(links.all).toStrictEqual([listed]);
		expect(await links.findDueForCheck(importedAt, 10)).toStrictEqual([listed]);
	});

	it("logs the counts it checked and blocked, never an address or a code", async () => {
		const { store, checker, importedFn, importedAt, recheck, logger } = setup();
		await store("listed-1", "https://evil.example/x");
		await store("clean-1", "https://example.com/");
		checker.listDomain("evil.example");
		await importedFn(importedAt);

		await recheck();

		expect(logger.entries).toStrictEqual([
			{ event: "short_links.recheck_destinations", outcome: "blocked", count: 1 },
			{
				event: "short_links.recheck_destinations",
				outcome: "rechecked",
				durationMs: 0,
				count: 2,
			},
		]);
		expect(JSON.stringify(logger.entries)).not.toMatch(/evil|example|listed|clean/u);
	});
});
