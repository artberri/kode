import { describe, expect, it } from "vitest";

import { uuidv7 } from "../uuidv7";

const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u;

describe("uuidv7", () => {
	it("is a UUID with version 7 and the RFC 9562 variant", () => {
		expect(uuidv7()).toMatch(UUID_V7);
	});

	it("starts with the time in milliseconds, so it sorts by creation time", () => {
		const id = uuidv7(Date.UTC(2026, 11, 1, 15, 30));

		expect(id.replace("-", "").slice(0, 12)).toBe(
			Date.UTC(2026, 11, 1, 15, 30).toString(16).padStart(12, "0"),
		);
		expect(uuidv7(1_000) < uuidv7(1_001)).toBe(true);
	});

	it("differs between two ids made in the same millisecond", () => {
		expect(uuidv7(1_000)).not.toBe(uuidv7(1_000));
	});
});
