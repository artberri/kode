import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
	type OpenBackend,
	REPOSITORY_BACKENDS,
	type Repositories,
} from "../__testing__/repository-backends";

const NOW = new Date("2026-12-01T10:00:00.123Z");
const ANE = "a".repeat(64);
const JON = "b".repeat(64);
const MINUTE_MS = 60 * 1000;

function minutesAgo(minutes: number): Date {
	return new Date(NOW.getTime() - minutes * MINUTE_MS);
}

describe.each(REPOSITORY_BACKENDS)("EmailRequestLog, $name", (backend) => {
	let store: OpenBackend;
	let requestLog: Repositories["requestLog"];

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	beforeEach(async () => {
		({ requestLog } = await store.empty());
	});

	it("counts nothing for an address it never saw", async () => {
		expect(await requestLog.countSince(ANE, minutesAgo(15))).toBe(0);
	});

	it("counts an address's requests made after an instant, and not those at or before it", async () => {
		await requestLog.record(ANE, minutesAgo(20));
		await requestLog.record(ANE, minutesAgo(15));
		await requestLog.record(ANE, minutesAgo(10));
		await requestLog.record(ANE, NOW);

		expect(await requestLog.countSince(ANE, minutesAgo(15))).toBe(2);
		expect(await requestLog.countSince(ANE, minutesAgo(30))).toBe(4);
	});

	it("counts two requests at the same instant as two", async () => {
		await requestLog.record(ANE, NOW);
		await requestLog.record(ANE, NOW);

		expect(await requestLog.countSince(ANE, minutesAgo(1))).toBe(2);
	});

	it("counts each address apart", async () => {
		await requestLog.record(ANE, NOW);
		await requestLog.record(JON, NOW);
		await requestLog.record(JON, NOW);

		expect(await requestLog.countSince(ANE, minutesAgo(1))).toBe(1);
		expect(await requestLog.countSince(JON, minutesAgo(1))).toBe(2);
	});

	it("deletes the requests made by an instant, says how many, and keeps the later ones", async () => {
		await requestLog.record(ANE, minutesAgo(20));
		await requestLog.record(JON, minutesAgo(15));
		await requestLog.record(ANE, minutesAgo(10));

		expect(await requestLog.deleteMadeBy(minutesAgo(15))).toBe(2);

		expect(await requestLog.countSince(ANE, minutesAgo(60))).toBe(1);
		expect(await requestLog.countSince(JON, minutesAgo(60))).toBe(0);
	});

	it("deletes nothing, and says so, when every request is newer", async () => {
		await requestLog.record(ANE, NOW);

		expect(await requestLog.deleteMadeBy(minutesAgo(1))).toBe(0);
	});
});
