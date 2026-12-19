import { describe, expect, it } from "vitest";

import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import type { EditShortLinkInput } from "../edit-short-link";
import { redirectEntryOf } from "../redirect-directory";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

/** The link `gure-denda`, blocked as the nightly re-check does: saved, with its redirect entry. */
async function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	await useCases.createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/",
		code: "gure-denda",
		title: "Denda",
		source: "newsletter",
	});
	for (const link of dependencies.links.all) {
		const blocked = link.block(new Date(NOW.getTime() + 30_000));
		// oxlint-disable-next-line no-await-in-loop -- the one link
		await dependencies.links.save(blocked);
		// oxlint-disable-next-line no-await-in-loop -- as above
		await dependencies.directory.put(blocked.code, redirectEntryOf(blocked));
	}
	dependencies.logger.entries.length = 0;
	dependencies.checker.asked.length = 0;
	dependencies.clock.advance(60_000);
	const edit = async (input: Omit<EditShortLinkInput, "accountId" | "code">) =>
		await useCases.editShortLink.execute({
			accountId: ACCOUNT_ID,
			code: "gure-denda",
			...input,
		});
	return { ...dependencies, ...useCases, edit };
}

describe("editShortLink on a blocked link", () => {
	it("unblocks a blocked link whose new destination is clean, and its redirect entry follows", async () => {
		const dependencies = await setup();
		dependencies.checker.listDomain("example.com");

		expect(await dependencies.edit({ destination: "https://example.org/ona" })).toStrictEqual({
			status: "edited",
			code: "gure-denda",
		});

		const [link] = dependencies.links.all;
		expect(link).toMatchObject({
			status: "active",
			destination: "https://example.org/ona",
			checkedAt: dependencies.clock.now(),
			updatedAt: dependencies.clock.now(),
		});
		expect(dependencies.directory.entries.get("gure-denda")).toMatchObject({
			status: "active",
			destination: "https://example.org/ona",
		});
	});

	it("keeps a blocked link blocked when its new destination is listed, and refuses it", async () => {
		const dependencies = await setup();
		dependencies.checker.listDomain("evil.example");
		const before = {
			links: dependencies.links.all,
			entries: new Map(dependencies.directory.entries),
		};

		expect(await dependencies.edit({ destination: "https://evil.example/" })).toStrictEqual({
			status: "invalid",
			field: "destination",
			reason: "unsafe-destination",
		});

		expect(dependencies.links.all).toStrictEqual(before.links);
		expect(dependencies.directory.entries).toStrictEqual(before.entries);
	});

	it("checks a blocked link's destination again even when only its title changes", async () => {
		const dependencies = await setup();
		dependencies.checker.listDomain("example.com");

		expect(
			await dependencies.edit({
				destination: "https://example.com/",
				source: "newsletter",
				title: "Beste",
			}),
		).toMatchObject({ status: "invalid", reason: "unsafe-destination" });
		expect(dependencies.links.all[0]?.status).toBe("blocked");

		dependencies.checker.clear();
		expect(
			await dependencies.edit({
				destination: "https://example.com/",
				source: "newsletter",
				title: "Beste",
			}),
		).toStrictEqual({ status: "edited", code: "gure-denda" });
		expect(dependencies.links.all[0]?.status).toBe("active");
	});
});
