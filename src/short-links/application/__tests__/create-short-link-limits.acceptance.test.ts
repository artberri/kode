import { describe, expect, it } from "vitest";

import { CREATIONS_KEPT_MS, DAILY_LINK_LIMIT, TOTAL_LINK_LIMIT } from "../../domain/limits";
import { shortLinkDependencies } from "../../infrastructure/__testing__/dependencies";
import { newShortLink } from "../../infrastructure/__testing__/fixtures";
import { shortLinkUseCases } from "../../infrastructure/__testing__/use-cases";
import type { CreateShortLinkInput } from "../create-short-link";

const NOW = new Date("2026-12-10T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const FIRST: Omit<CreateShortLinkInput, "accountId"> = { destination: "example.com" };
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";

function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	const create = async (input: Omit<CreateShortLinkInput, "accountId"> = FIRST) =>
		await useCases.createShortLink.execute({ accountId: ACCOUNT_ID, ...input });
	/** Notes `count` creations of the account, made `agoMs` before now. */
	const noteCreations = async (count: number, agoMs: number, accountId = ACCOUNT_ID) => {
		for (let index = 0; index < count; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- noted one after the other, as they were made
			await dependencies.creations.record(accountId, new Date(NOW.getTime() - agoMs));
		}
	};
	/** Saves `count` links of the account, coded `link-1` onwards, without noting their creation. */
	const holdLinks = async (count: number, accountId = ACCOUNT_ID) => {
		for (let index = 1; index <= count; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- saved one after the other
			await dependencies.links.save(
				newShortLink({ accountId, code: `link-${index}`, now: NOW }),
			);
		}
	};
	return { ...dependencies, ...useCases, create, noteCreations, holdLinks };
}

describe("createShortLink limits", () => {
	it("notes each link it creates, once", async () => {
		const { create, creations } = setup();

		await create({ destination: "example.com", code: "uno-uno" });

		expect(creations.all).toStrictEqual([{ accountId: ACCOUNT_ID, createdAt: NOW }]);
	});

	it("refuses the link after the daily limit, and stores and notes nothing", async () => {
		const { create, noteCreations, links, directory, creations, logger } = setup();
		await noteCreations(DAILY_LINK_LIMIT, 60 * 1000);

		expect(await create()).toStrictEqual({ status: "limited", reason: "daily-limit" });

		expect(links.all).toHaveLength(0);
		expect(directory.entries.size).toBe(0);
		expect(creations.all).toHaveLength(DAILY_LINK_LIMIT);
		expect(logger.entries).toStrictEqual([
			{ event: "short_links.check_rate_limit", outcome: "refused", reason: "daily-limit" },
			{ event: "short_links.create_short_link", outcome: "limited", durationMs: 0 },
		]);
	});

	it("allows the last link of the day, and refuses the next", async () => {
		const { create, noteCreations } = setup();
		await noteCreations(DAILY_LINK_LIMIT - 1, 60 * 1000);

		expect(await create()).toMatchObject({ status: "created" });
		expect(await create({ destination: "example.org" })).toStrictEqual({
			status: "limited",
			reason: "daily-limit",
		});
	});

	it("stops counting a link 24 hours after it was created", async () => {
		const { create, noteCreations, clock } = setup();
		await noteCreations(DAILY_LINK_LIMIT, 0);
		expect(await create()).toStrictEqual({ status: "limited", reason: "daily-limit" });

		clock.advance(CREATIONS_KEPT_MS - 1);
		expect(await create()).toStrictEqual({ status: "limited", reason: "daily-limit" });

		clock.advance(1);
		expect(await create()).toMatchObject({ status: "created" });
	});

	it("counts deleted links towards the daily limit", async () => {
		const { create, deleteShortLink, noteCreations, links } = setup();
		await noteCreations(DAILY_LINK_LIMIT - 1, 60 * 1000);
		const created = await create({ destination: "example.com", code: "uno-uno" });
		expect(created).toMatchObject({ status: "created" });

		await deleteShortLink.execute({ accountId: ACCOUNT_ID, code: "uno-uno" });

		expect(links.all).toHaveLength(0);
		expect(await create()).toStrictEqual({ status: "limited", reason: "daily-limit" });
	});

	it("fails without leaving a link or an entry when the creation can't be noted", async () => {
		const { create, creations, links, directory } = setup();
		creations.failNextRecord();

		await expect(create({ destination: "example.com", code: "uno-uno" })).rejects.toThrow(
			Error,
		);

		expect(links.all).toHaveLength(0);
		expect(directory.entries.size).toBe(0);
	});

	it("counts each account apart", async () => {
		const { create, noteCreations } = setup();
		await noteCreations(DAILY_LINK_LIMIT, 60 * 1000, OTHER_ACCOUNT_ID);

		expect(await create()).toMatchObject({ status: "created" });
	});

	it("refuses the link of an account that holds the most links, and a deleted one frees a place", async () => {
		const { create, holdLinks, deleteShortLink, links, creations } = setup();
		await holdLinks(TOTAL_LINK_LIMIT);

		expect(await create()).toStrictEqual({ status: "limited", reason: "total-limit" });
		expect(links.all).toHaveLength(TOTAL_LINK_LIMIT);
		expect(creations.all).toHaveLength(0);

		await deleteShortLink.execute({ accountId: ACCOUNT_ID, code: "link-1" });

		expect(await create()).toMatchObject({ status: "created" });
	});

	it("tells a field that is wrong before telling the limit", async () => {
		const { create, noteCreations } = setup();
		await noteCreations(DAILY_LINK_LIMIT, 60 * 1000);

		expect(await create({ destination: "not a destination" })).toStrictEqual({
			status: "invalid",
			field: "destination",
			reason: "invalid-destination",
		});
	});

	it("never limits editing, pausing, resuming or deleting", async () => {
		const {
			create,
			editShortLink,
			pauseShortLink,
			resumeShortLink,
			deleteShortLink,
			noteCreations,
		} = setup();
		await create({ destination: "example.com", code: "uno-uno" });
		await noteCreations(DAILY_LINK_LIMIT, 60 * 1000);

		expect(
			await editShortLink.execute({
				accountId: ACCOUNT_ID,
				code: "uno-uno",
				destination: "example.org",
			}),
		).toMatchObject({ status: "edited" });
		expect(
			await pauseShortLink.execute({ accountId: ACCOUNT_ID, code: "uno-uno" }),
		).toMatchObject({
			status: "paused",
		});
		expect(
			await resumeShortLink.execute({ accountId: ACCOUNT_ID, code: "uno-uno" }),
		).toMatchObject({
			status: "resumed",
		});
		expect(
			await deleteShortLink.execute({ accountId: ACCOUNT_ID, code: "uno-uno" }),
		).toMatchObject({
			status: "deleted",
		});
	});
});
