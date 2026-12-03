import { describe, expect, it } from "vitest";

import { Query } from "../query";

/** A query that answers twice what it's given. */
class Double extends Query<number, number> {
	protected async handle(input: number): Promise<number> {
		return await Promise.resolve(input * 2);
	}
}

describe("Query", () => {
	it("answers what it handled, with no logger to write a line to", async () => {
		expect(await new Double().execute(21)).toBe(42);
	});
});
