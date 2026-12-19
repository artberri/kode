import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { BLOCKLIST_FEEDS } from "../../domain/blocklist";
import {
	domainEntry,
	FakeBlocklistFeeds,
	urlEntry,
} from "../../infrastructure/__testing__/fake-blocklist-feeds";
import { InMemoryBlocklistRepository } from "../../infrastructure/__testing__/in-memory-blocklist-repository";
import { ImportBlocklist } from "../import-blocklist";

const NOW = new Date("2026-12-19T02:30:00Z");

function setup(feeds: FakeBlocklistFeeds) {
	const repository = new InMemoryBlocklistRepository();
	const logger = new InMemoryLogger();
	const command = new ImportBlocklist(feeds, repository, new FixedClock(NOW), logger);
	return { repository, logger, command };
}

/** The lines the import logged for one feed, without the command's own. */
function feedLines(logger: InMemoryLogger, feed = "cert-pl") {
	return logger.entries.filter(
		(entry) => entry.event === "short_links.import_blocklist_feed" && entry.reason === feed,
	);
}

describe("importBlocklist", () => {
	it("stores every entry of a feed the first time, and records the import", async () => {
		const entries = [domainEntry("evil.example"), urlEntry("shared.example", "/login")];
		const { repository, command } = setup(FakeBlocklistFeeds.serving({ "cert-pl": entries }));

		await command.execute();

		expect(repository.entriesOf("cert-pl")).toStrictEqual(entries);
		expect(await repository.lastImport("cert-pl")).toStrictEqual({
			importedAt: NOW,
			entries: 2,
		});
	});

	it("adds the new entries and removes the gone ones, keeping the rest", async () => {
		const kept = domainEntry("kept.example");
		const gone = domainEntry("gone.example");
		const fresh = domainEntry("fresh.example");
		const { repository, logger, command } = setup(
			FakeBlocklistFeeds.serving({ "cert-pl": [kept, fresh] }),
		);
		await repository.replace("cert-pl", { added: [kept, gone], removed: [] }, NOW);

		await command.execute();

		expect(repository.entriesOf("cert-pl")).toStrictEqual([kept, fresh]);
		expect(feedLines(logger)).toStrictEqual([
			{
				event: "short_links.import_blocklist_feed",
				outcome: "added",
				reason: "cert-pl",
				count: 1,
			},
			{
				event: "short_links.import_blocklist_feed",
				outcome: "removed",
				reason: "cert-pl",
				count: 1,
			},
			{
				event: "short_links.import_blocklist_feed",
				outcome: "kept",
				reason: "cert-pl",
				count: 1,
			},
		]);
	});

	it("keeps a feed's entries when it is unavailable, and says so", async () => {
		const old = domainEntry("old.example");
		const { repository, logger, command } = setup(FakeBlocklistFeeds.serving({}));
		await repository.replace("cert-pl", { added: [old], removed: [] }, NOW);

		const result = await command.execute();

		expect(repository.entriesOf("cert-pl")).toStrictEqual([old]);
		expect(feedLines(logger)).toContainEqual({
			event: "short_links.import_blocklist_feed",
			outcome: "feed-unavailable",
			reason: "cert-pl",
		});
		expect(result.status).toBe("feeds-kept");
	});

	it("keeps a feed's entries when it answers with fewer than half of them", async () => {
		const stored = ["a", "b", "c", "d"].map((name) => domainEntry(`${name}.example`));
		const { repository, logger, command } = setup(
			FakeBlocklistFeeds.serving({ "cert-pl": [domainEntry("a.example")] }),
		);
		await repository.replace("cert-pl", { added: stored, removed: [] }, NOW);

		await command.execute();

		expect(repository.entriesOf("cert-pl")).toStrictEqual(stored);
		expect(feedLines(logger)).toContainEqual({
			event: "short_links.import_blocklist_feed",
			outcome: "feed-shrank",
			reason: "cert-pl",
		});
	});

	it("accepts a feed that shrank by exactly half", async () => {
		const stored = ["a", "b", "c", "d"].map((name) => domainEntry(`${name}.example`));
		const left = stored.slice(0, 2);
		const { repository, command } = setup(FakeBlocklistFeeds.serving({ "cert-pl": left }));
		await repository.replace("cert-pl", { added: stored, removed: [] }, NOW);

		await command.execute();

		expect(repository.entriesOf("cert-pl")).toStrictEqual(left);
	});

	it("imports each feed on its own, whatever happened to another", async () => {
		const entry = domainEntry("evil.example");
		const { repository, command } = setup(FakeBlocklistFeeds.serving({ phishunt: [entry] }));

		await command.execute();

		expect(repository.entriesOf("phishunt")).toStrictEqual([entry]);
		expect(repository.entriesOf("cert-pl")).toStrictEqual([]);
	});

	it("logs the feed and the counts, never an entry", async () => {
		const { logger, command } = setup(
			FakeBlocklistFeeds.serving({ "cert-pl": [domainEntry("secret-phish.example")] }),
		);

		await command.execute();

		expect(JSON.stringify(logger.entries)).not.toContain("secret-phish");
		expect(logger.entries.at(-1)).toStrictEqual({
			event: "short_links.import_blocklist",
			outcome: "feeds-kept",
			durationMs: 0,
			count: 3,
		});
	});

	it("answers imported when no feed was kept", async () => {
		const every = Object.fromEntries(
			BLOCKLIST_FEEDS.map((feed) => [feed, [domainEntry(`${feed}.example`)]]),
		);
		const { command } = setup(FakeBlocklistFeeds.serving(every));

		expect(await command.execute()).toStrictEqual({ status: "imported", count: 0 });
	});
});
