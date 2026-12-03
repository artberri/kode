import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { isReservedWord } from "../reserved-words";

// A top-level name in public/ or src/app/ is a path on kode.eus, so a username must never take it.
// A route group `(x)` adds no segment, so its children are top-level names too. Private folders
// `_x`, dynamic segments `[x]`, slots `@x` and names with a dot can't be usernames (a-z, 0-9
// and -), so they are skipped.
const USERNAME_SHAPED = /^[a-z0-9-]+$/iu;
const ROUTE_GROUP = /^\(.+\)$/u;

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

async function publicNames(folder: string): Promise<string[]> {
	const names = await readdir(folder);
	return names.filter((name) => USERNAME_SHAPED.test(name));
}

/** The top-level route segments under an `app/` folder, looking inside route groups. */
async function routeNames(folder: string): Promise<string[]> {
	const entries = await readdir(folder, { withFileTypes: true });
	const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
	const grouped = await Promise.all(
		folders
			.filter((name) => ROUTE_GROUP.test(name))
			.map((name) => routeNames(join(folder, name))),
	);
	return [...folders.filter((name) => USERNAME_SHAPED.test(name)), ...grouped.flat()];
}

describe("reserved words against the files that take a path", () => {
	it("reserves every top-level name in public/ a username could take", async () => {
		const names = await publicNames(join(ROOT, "public"));

		expect(names).toContain("fonts");
		expect(names.filter((name) => !isReservedWord(name))).toEqual([]);
	});

	it("reserves every top-level route folder in src/app/ a username could take", async () => {
		const names = await routeNames(join(ROOT, "src/app"));

		expect(names).toContain("dashboard");
		expect(names.filter((name) => !isReservedWord(name))).toEqual([]);
	});

	it("finds route folders inside route groups and skips names a username can't take", async () => {
		const app = await mkdtemp(join(tmpdir(), "kode-app-"));
		try {
			const folders = [
				"prezioak",
				"(site)/laguntza",
				"(site)/(legal)/baldintzak",
				"_components",
				"[username]",
				"@modal",
				".well-known",
			];
			await Promise.all(folders.map((path) => mkdir(join(app, path), { recursive: true })));

			expect((await routeNames(app)).toSorted()).toEqual([
				"baldintzak",
				"laguntza",
				"prezioak",
			]);
		} finally {
			await rm(app, { recursive: true, force: true });
		}
	});
});
