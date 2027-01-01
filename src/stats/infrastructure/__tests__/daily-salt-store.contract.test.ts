import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { utcDayOf } from "../../domain/daily-salt";
import {
	DAILY_SALT_BACKENDS,
	type OpenDailySaltBackend,
} from "../__testing__/daily-salt-store-backends";

// Days a little ahead of now, so KV's minimum expiry never moves the expiration the test checks.
const DAY_MS = 24 * 60 * 60 * 1000;
const dayAt = (offset: number) => utcDayOf(new Date(Date.now() + offset * DAY_MS));
const DAY = dayAt(3);
const END_OF_DAY = Date.parse(`${dayAt(4)}T00:00:00Z`) / 1000;

describe.each(DAILY_SALT_BACKENDS)("DailySaltStore, $name", (backend) => {
	let open: OpenDailySaltBackend;

	beforeAll(async () => {
		open = await backend.open();
	});

	afterAll(async () => {
		await open.dispose();
	});

	it("finds no salt for a day it hasn't made one for", async () => {
		expect(await open.store.find(dayAt(2))).toBeUndefined();
	});

	it("makes a salt that expires at the end of its UTC day", async () => {
		expect(await open.store.ensure(DAY)).toBe("created");

		const salt = await open.store.find(DAY);
		expect(salt?.day).toBe(DAY);
		expect(salt?.value).toMatch(/^[0-9a-f]{64}$/u);
		expect(await open.expirationOf(DAY)).toBe(END_OF_DAY);
	});

	it("never replaces an existing salt", async () => {
		const before = await open.store.find(DAY);

		expect(await open.store.ensure(DAY)).toBe("existing");

		expect(await open.store.find(DAY)).toStrictEqual(before);
	});

	it("makes a different salt for each day", async () => {
		await open.store.ensure(dayAt(4));

		expect((await open.store.find(dayAt(4)))?.value).not.toBe(
			(await open.store.find(DAY))?.value,
		);
	});
});
