import { readdir } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { isReservedWord } from "./reserved-words";

// A top-level name in public/ or src/app/ is a path on kode.eus, so a username must never take it.
// Route groups `(x)`, private folders `_x`, dynamic segments `[x]`, slots `@x` and names with a
// dot can't be usernames (a-z, 0-9 and -), so they are skipped.
const USERNAME_SHAPED = /^[a-z0-9-]+$/iu;

async function namesIn(folder: string, onlyFolders: boolean): Promise<string[]> {
	const entries = await readdir(new URL(`../../../${folder}/`, import.meta.url), {
		withFileTypes: true,
	});
	return entries
		.filter((entry) => !onlyFolders || entry.isDirectory())
		.map((entry) => entry.name)
		.filter((name) => USERNAME_SHAPED.test(name));
}

describe("reserved words against the files that take a path", () => {
	it("reserves every top-level name in public/ a username could take", async () => {
		const names = await namesIn("public", false);

		expect(names).toContain("fonts");
		expect(names.filter((name) => !isReservedWord(name))).toEqual([]);
	});

	it("reserves every top-level route folder in src/app/ a username could take", async () => {
		const names = await namesIn("src/app", true);

		expect(names).toContain("dashboard");
		expect(names.filter((name) => !isReservedWord(name))).toEqual([]);
	});
});
