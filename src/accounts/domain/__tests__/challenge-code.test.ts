import { describe, expect, it } from "vitest";

import { drawChallengeCode, normalizeChallengeCode } from "../challenge-code";

/** A random source that hands out these values, in order. */
function values(...queue: number[]): () => number {
	return () => {
		const next = queue.shift();
		if (next === undefined) {
			throw new Error("the random source ran out of values");
		}
		return next;
	};
}

describe("normalizeChallengeCode", () => {
	it.each(["123456", "123 456", "123-456", " 12 34-56 "])("reads %j as its digits", (typed) => {
		expect(normalizeChallengeCode(typed)).toBe("123456");
	});
});

describe("drawChallengeCode", () => {
	it("gives 6 digits, zero-padded", () => {
		expect(drawChallengeCode(values(7))).toBe("000007");
		expect(drawChallengeCode(values(0))).toBe("000000");
	});

	it("takes the value modulo a million below the last full million", () => {
		expect(drawChallengeCode(values(4_293_999_999))).toBe("999999");
		expect(drawChallengeCode(values(1_234_567))).toBe("234567");
	});

	it("draws again on a value past the last full million, so no code is likelier than another", () => {
		expect(drawChallengeCode(values(4_294_000_000, 4_294_967_295, 42))).toBe("000042");
	});
});
