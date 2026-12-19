import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ShortLinkCreationLog } from "../../application/short-link-creation-log";
import {
	CREATION_LOG_BACKENDS,
	type OpenCreationLogBackend,
} from "../__testing__/creation-log-backends";

const NOW = new Date("2026-12-01T10:00:00.123Z");
const ANE = "0193a1b2-0000-7000-8000-0000000000aa";
const JON = "0193a1b2-0000-7000-8000-0000000000bb";
const HOUR_MS = 60 * 60 * 1000;

function hoursAgo(hours: number): Date {
	return new Date(NOW.getTime() - hours * HOUR_MS);
}

describe.each(CREATION_LOG_BACKENDS)("ShortLinkCreationLog, $name", (backend) => {
	let store: OpenCreationLogBackend;
	let creations: ShortLinkCreationLog;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		creations = await store.empty();
	});

	it("counts nothing for an account that never created a link", async () => {
		expect(await creations.countSince(ANE, hoursAgo(24))).toBe(0);
	});

	it("counts an account's creations made after an instant, and not those at or before it", async () => {
		await creations.record(ANE, hoursAgo(30));
		await creations.record(ANE, hoursAgo(24));
		await creations.record(ANE, hoursAgo(10));
		await creations.record(ANE, NOW);

		expect(await creations.countSince(ANE, hoursAgo(24))).toBe(2);
		expect(await creations.countSince(ANE, hoursAgo(48))).toBe(4);
	});

	it("counts two creations at the same instant as two", async () => {
		await creations.record(ANE, NOW);
		await creations.record(ANE, NOW);

		expect(await creations.countSince(ANE, hoursAgo(1))).toBe(2);
	});

	it("counts each account apart", async () => {
		await creations.record(ANE, NOW);
		await creations.record(JON, NOW);
		await creations.record(JON, NOW);

		expect(await creations.countSince(ANE, hoursAgo(1))).toBe(1);
		expect(await creations.countSince(JON, hoursAgo(1))).toBe(2);
	});

	it("deletes the creations made by an instant, says how many, and keeps the later ones", async () => {
		await creations.record(ANE, hoursAgo(30));
		await creations.record(JON, hoursAgo(24));
		await creations.record(ANE, hoursAgo(10));

		expect(await creations.deleteOlderThan(hoursAgo(24))).toBe(2);

		expect(await creations.countSince(ANE, hoursAgo(60))).toBe(1);
		expect(await creations.countSince(JON, hoursAgo(60))).toBe(0);
	});

	it("deletes nothing, and says so, when every creation is newer", async () => {
		await creations.record(ANE, NOW);

		expect(await creations.deleteOlderThan(hoursAgo(1))).toBe(0);
	});

	it("deletes every creation of an account, and only its", async () => {
		await creations.record(ANE, hoursAgo(1));
		await creations.record(ANE, NOW);
		await creations.record(JON, NOW);

		await creations.deleteByAccount(ANE);

		expect(await creations.countSince(ANE, hoursAgo(48))).toBe(0);
		expect(await creations.countSince(JON, hoursAgo(48))).toBe(1);
	});
});
