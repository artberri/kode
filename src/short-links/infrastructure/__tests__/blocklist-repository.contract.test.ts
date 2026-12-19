import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { BlocklistRepository } from "../../application/blocklist-repository";
import {
	BLOCKLIST_BACKENDS,
	type OpenBlocklistBackend,
} from "../__testing__/blocklist-repository-backends";
import { domainEntry, urlEntry } from "../__testing__/fake-blocklist-feeds";

const NOW = new Date("2026-12-19T02:30:00.123Z");
const LATER = new Date("2026-12-20T02:30:00.456Z");

describe.each(BLOCKLIST_BACKENDS)("BlocklistRepository, $name", (backend) => {
	let store: OpenBlocklistBackend;
	let repository: BlocklistRepository;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		repository = await store.empty();
	});

	it("has no values and no import before the first one", async () => {
		expect(await repository.values("cert-pl")).toStrictEqual(new Set());
		expect(await repository.lastImport("cert-pl")).toBeUndefined();
	});

	it("keeps the values it was given, and records the import", async () => {
		await repository.replace(
			"cert-pl",
			{
				added: [domainEntry("evil.example"), urlEntry("shared.example", "/login")],
				removed: [],
			},
			NOW,
		);

		expect(await repository.values("cert-pl")).toStrictEqual(
			new Set(["evil.example", "shared.example/login"]),
		);
		expect(await repository.lastImport("cert-pl")).toStrictEqual({
			importedAt: NOW,
			entries: 2,
		});
	});

	it("removes the values it is told to, and counts what is left", async () => {
		await repository.replace(
			"cert-pl",
			{ added: [domainEntry("a.example"), domainEntry("b.example")], removed: [] },
			NOW,
		);

		await repository.replace(
			"cert-pl",
			{ added: [domainEntry("c.example")], removed: ["a.example"] },
			LATER,
		);

		expect(await repository.values("cert-pl")).toStrictEqual(
			new Set(["b.example", "c.example"]),
		);
		expect(await repository.lastImport("cert-pl")).toStrictEqual({
			importedAt: LATER,
			entries: 2,
		});
	});

	it("keeps each feed apart, even for the same value", async () => {
		await repository.replace(
			"cert-pl",
			{ added: [domainEntry("evil.example")], removed: [] },
			NOW,
		);
		await repository.replace(
			"phishunt",
			{ added: [domainEntry("evil.example")], removed: [] },
			NOW,
		);

		await repository.replace("cert-pl", { added: [], removed: ["evil.example"] }, LATER);

		expect(await repository.values("cert-pl")).toStrictEqual(new Set());
		expect(await repository.values("phishunt")).toStrictEqual(new Set(["evil.example"]));
	});

	it("takes an entry it already has without failing", async () => {
		const entry = domainEntry("evil.example");
		await repository.replace("cert-pl", { added: [entry], removed: [] }, NOW);

		await repository.replace("cert-pl", { added: [entry], removed: [] }, LATER);

		expect(await repository.lastImport("cert-pl")).toStrictEqual({
			importedAt: LATER,
			entries: 1,
		});
	});

	it("writes a first import of many thousands of entries", async () => {
		const entries = Array.from({ length: 4500 }, (_, index) =>
			domainEntry(`d${index}.example`),
		);

		await repository.replace("cert-pl", { added: entries, removed: [] }, NOW);

		expect((await repository.values("cert-pl")).size).toBe(4500);
		expect(await repository.lastImport("cert-pl")).toStrictEqual({
			importedAt: NOW,
			entries: 4500,
		});
	});
});
