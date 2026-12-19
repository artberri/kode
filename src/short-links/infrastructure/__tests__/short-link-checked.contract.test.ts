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
});
