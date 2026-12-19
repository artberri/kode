import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ShortLinkRepository } from "../../application/short-link-repository";
import { newShortLink } from "../__testing__/fixtures";
import {
	type OpenShortLinkBackend,
	SHORT_LINK_BACKENDS,
} from "../__testing__/short-link-repository-backends";

const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const NOW = new Date("2026-12-10T10:00:00.123Z");
const LATER = new Date("2026-12-11T09:30:00.456Z");

describe.each(SHORT_LINK_BACKENDS)("ShortLinkRepository checked_at, $name", (backend) => {
	let store: OpenShortLinkBackend;
	let links: ShortLinkRepository;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		links = await store.empty();
	});

	it("reads back when a link was checked, or that it never was", async () => {
		const unchecked = newShortLink({ accountId: ANE, code: "unchecked", now: NOW });
		const checked = newShortLink({ accountId: ANE, code: "checked-1", now: NOW }).checked(
			LATER,
		);
		await links.save(unchecked);
		await links.save(checked);

		expect((await links.findByCode(unchecked.code))?.checkedAt).toBeUndefined();
		expect(await links.findByCode(checked.code)).toStrictEqual(checked);
		expect((await links.findByCode(checked.code))?.checkedAt).toStrictEqual(LATER);
	});

	it("keeps the check date when the link is saved again changed", async () => {
		const checked = newShortLink({ accountId: ANE, code: "checked-1", now: NOW }).checked(NOW);
		await links.save(checked);

		await links.save(checked.pause(LATER));

		expect((await links.findByCode(checked.code))?.checkedAt).toStrictEqual(NOW);
	});

	describe("findDueForCheck", () => {
		const BEFORE = new Date("2026-12-12T02:30:00.000Z");
		const DAY = 24 * 60 * 60 * 1000;

		it("finds the links never checked first, then the ones checked before the date, oldest check first", async () => {
			const never = newShortLink({ accountId: ANE, code: "never-1", now: NOW });
			const old = newShortLink({ accountId: ANE, code: "old-1", now: NOW }).checked(
				new Date(BEFORE.getTime() - 2 * DAY),
			);
			const older = newShortLink({ accountId: ANE, code: "older-1", now: NOW }).checked(
				new Date(BEFORE.getTime() - 3 * DAY),
			);
			const fresh = newShortLink({ accountId: ANE, code: "fresh-1", now: NOW }).checked(
				BEFORE,
			);
			for (const link of [old, fresh, never, older]) {
				// oxlint-disable-next-line no-await-in-loop -- saved in order
				await links.save(link);
			}

			const due = await links.findDueForCheck(BEFORE, 10);

			expect(due.map(({ code }) => code)).toStrictEqual(["never-1", "older-1", "old-1"]);
			expect(due[1]).toStrictEqual(older);
		});

		it("finds at most the limit, and leaves out the blocked links, which only an edit unblocks", async () => {
			const first = newShortLink({ accountId: ANE, code: "first-1", now: NOW });
			const second = newShortLink({ accountId: ANE, code: "second-1", now: LATER });
			const blocked = newShortLink({ accountId: ANE, code: "blocked-1", now: NOW }).block(
				NOW,
			);
			for (const link of [blocked, second, first]) {
				// oxlint-disable-next-line no-await-in-loop -- saved in order
				await links.save(link);
			}

			expect((await links.findDueForCheck(BEFORE, 1)).map(({ code }) => code)).toHaveLength(
				1,
			);
			expect((await links.findDueForCheck(BEFORE, 10)).map(({ code }) => code)).toStrictEqual(
				["first-1", "second-1"],
			);
		});
	});

	describe("markChecked", () => {
		it("records the check date of the links named, and changes nothing else", async () => {
			const one = newShortLink({ accountId: ANE, code: "one-1", now: NOW });
			const two = newShortLink({ accountId: ANE, code: "two-1", now: NOW });
			const three = newShortLink({ accountId: ANE, code: "three-1", now: NOW });
			for (const link of [one, two, three]) {
				// oxlint-disable-next-line no-await-in-loop -- saved in order
				await links.save(link);
			}

			await links.markChecked(
				[one.id, two.id, "0193a1b2-0000-7000-8000-00000000ffff"],
				LATER,
			);

			expect(await links.findByCode(one.code)).toStrictEqual(one.checked(LATER));
			expect(await links.findByCode(two.code)).toStrictEqual(two.checked(LATER));
			expect(await links.findByCode(three.code)).toStrictEqual(three);
		});

		it("does nothing for no ids", async () => {
			await expect(links.markChecked([], LATER)).resolves.toBeUndefined();
		});
	});

	it("keeps a blocked link blocked when it is read back", async () => {
		const blocked = newShortLink({ accountId: ANE, code: "blocked-1", now: NOW }).block(LATER);
		await links.save(blocked);

		expect(await links.findByCode(blocked.code)).toStrictEqual(blocked);
	});
});
