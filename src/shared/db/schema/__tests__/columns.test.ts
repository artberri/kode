import { getTableConfig } from "drizzle-orm/sqlite-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { owners } from "../../__testing__/fixture";

// Drizzle calls each column's default on its own, so a clock that ticks between the two calls
// must not give a new row an updated_at after its created_at.
const columns = getTableConfig(owners).columns;

function defaultOf(name: string): () => unknown {
	const defaultFn = columns.find((column) => column.name === name)?.defaultFn;
	if (defaultFn === undefined) {
		throw new Error(`${name} has no default`);
	}
	return defaultFn;
}

describe("timestamps", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-01T09:30:15.476Z") });
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("give a new row the same created_at and updated_at when the clock ticks between them", () => {
		const createdAt = defaultOf("created_at")();
		vi.setSystemTime(new Date("2026-03-01T09:30:15.477Z"));
		const updatedAt = defaultOf("updated_at")();

		expect(updatedAt).toEqual(createdAt);
	});

	it("take a new instant for the next insert", async () => {
		const first = defaultOf("created_at")();
		await Promise.resolve();
		vi.setSystemTime(new Date("2026-03-01T09:30:16.000Z"));

		expect(defaultOf("created_at")()).toEqual(new Date("2026-03-01T09:30:16.000Z"));
		expect(first).toEqual(new Date("2026-03-01T09:30:15.476Z"));
	});
});
