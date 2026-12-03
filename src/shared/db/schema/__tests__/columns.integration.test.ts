import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import { children, FIXTURE_MIGRATIONS, owners } from "../../__testing__/fixture";

const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u;

describe("the shared columns", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1({ migrationsFolder: FIXTURE_MIGRATIONS });
	});

	afterAll(async () => {
		await local.dispose();
	});

	it("generate a UUIDv7 id and set both timestamps on insert", async () => {
		const before = Date.now();

		const owner = await insertOwner({ name: "Itziar" });

		expect(owner.id).toMatch(UUID_V7);
		expect(owner.createdAt.getTime()).toBeGreaterThanOrEqual(before);
		expect(owner.createdAt.getTime()).toBeLessThanOrEqual(Date.now());
		expect(owner.updatedAt).toEqual(owner.createdAt);
	});

	it("read a stored timestamp back as the same instant, to the millisecond", async () => {
		const instant = new Date("2026-03-01T09:30:15.123Z");

		const owner = await insertOwner({ name: "Mikel", createdAt: instant, updatedAt: instant });
		const [read] = await local.db
			.select({ createdAt: owners.createdAt, updatedAt: owners.updatedAt })
			.from(owners)
			.where(eq(owners.id, owner.id));

		expect(read).toEqual({ createdAt: instant, updatedAt: instant });
	});

	it("move updated_at on every update, and leave created_at", async () => {
		const past = new Date("2026-01-01T00:00:00.000Z");
		const owner = await insertOwner({ name: "Ane", createdAt: past, updatedAt: past });

		const [updated] = await local.db
			.update(owners)
			.set({ name: "Ane M." })
			.where(eq(owners.id, owner.id))
			.returning();

		expect(updated?.createdAt).toEqual(past);
		expect(updated?.updatedAt.getTime()).toBeGreaterThan(past.getTime());
	});

	it("delete the rows an owner owns along with it", async () => {
		const { id: ownerId } = await insertOwner({ name: "Jon" });
		await local.db.insert(children).values([{ ownerId }, { ownerId }]);

		await local.db.delete(owners).where(eq(owners.id, ownerId));

		expect(await local.db.select().from(children).where(eq(children.ownerId, ownerId))).toEqual(
			[],
		);
	});

	it("refuse a row whose owner doesn't exist", async () => {
		const insert = local.db
			.insert(children)
			.values({ ownerId: "0190a5d2-0000-7000-8000-000000000000" });

		expect(await databaseError(insert)).toMatch(/FOREIGN KEY constraint failed/u);
	});

	/** Inserts an owner and returns the row as stored. */
	async function insertOwner(
		values: typeof owners.$inferInsert,
	): Promise<typeof owners.$inferSelect> {
		const [owner] = await local.db.insert(owners).values(values).returning();
		if (owner === undefined) {
			throw new Error("the insert returned no row");
		}
		return owner;
	}
});

/** The database's own message for a query that fails, which Drizzle wraps as the error's cause. */
async function databaseError(query: PromiseLike<unknown>): Promise<string> {
	try {
		await query;
	} catch (error) {
		if (error instanceof Error && error.cause instanceof Error) {
			return error.cause.message;
		}
		throw error;
	}
	throw new Error("the query succeeded");
}
