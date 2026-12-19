import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ShortLinkRepository } from "../../application/short-link-repository";
import { newShortLink } from "../__testing__/fixtures";
import {
	type OpenShortLinkBackend,
	SHORT_LINK_BACKENDS,
} from "../__testing__/short-link-repository-backends";

const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const NOW = new Date("2026-12-10T10:00:00.123Z");

describe.each(SHORT_LINK_BACKENDS)("ShortLinkRepository.countByAccount, $name", (backend) => {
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

	it("counts nothing for an account with no links", async () => {
		expect(await links.countByAccount(ANE)).toBe(0);
	});

	it("counts each account's links apart, and not the ones deleted", async () => {
		const first = newShortLink({ accountId: ANE, code: "code-1", now: NOW });
		await links.save(first);
		await links.save(newShortLink({ accountId: ANE, code: "code-2", now: NOW }));
		await links.save(newShortLink({ accountId: JON, code: "code-3", now: NOW }));

		expect(await links.countByAccount(ANE)).toBe(2);
		expect(await links.countByAccount(JON)).toBe(1);

		await links.delete(first.id);

		expect(await links.countByAccount(ANE)).toBe(1);
	});
});
