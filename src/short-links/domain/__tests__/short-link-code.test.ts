import { describe, expect, it } from "vitest";

import {
	drawShortLinkCode,
	parseShortLinkCode,
	qrUrlOf,
	RESERVED_CODES,
	type ShortLinkCode,
	SHORT_LINK_CODE_ALPHABET,
} from "../short-link-code";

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

const LAST_FULL_RUN = 2 ** 32 - 4;

describe("drawShortLinkCode", () => {
	it("draws 6 characters of the alphabet", () => {
		const code = drawShortLinkCode(values(0, 1, 30, 31, 62, 5));
		expect(code).toHaveLength(6);
		expect(code).toBe("23z227");
		for (const character of code) {
			expect(SHORT_LINK_CODE_ALPHABET).toContain(character);
		}
	});

	it("has 31 characters with no lookalikes", () => {
		expect(SHORT_LINK_CODE_ALPHABET).toHaveLength(31);
		for (const lookalike of ["0", "1", "i", "l", "o"]) {
			expect(SHORT_LINK_CODE_ALPHABET).not.toContain(lookalike);
		}
	});

	it("draws again past the last multiple of 31", () => {
		const code = drawShortLinkCode(
			values(LAST_FULL_RUN, 2 ** 32 - 1, 0, 0, 0, 0, 0, LAST_FULL_RUN - 1),
		);
		expect(code).toBe("22222z");
	});

	it("keeps the last value of a full run", () => {
		const code = drawShortLinkCode(values(LAST_FULL_RUN - 1, 0, 0, 0, 0, 0));
		expect(code[0]).toBe(SHORT_LINK_CODE_ALPHABET[(LAST_FULL_RUN - 1) % 31]);
	});

	it("always draws a code that passes the chosen-code rules", () => {
		for (let seed = 0; seed < 500; seed++) {
			let state = seed + 1;
			const code = drawShortLinkCode(() => {
				state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
				return state;
			});
			expect(parseShortLinkCode(code)).toEqual({ status: "valid", code });
		}
	});
});

describe("parseShortLinkCode", () => {
	it.each([
		["abcd", "abcd"],
		["  Abc-123  ", "abc-123"],
		["MI-ESTEKA", "mi-esteka"],
		["a".repeat(30), "a".repeat(30)],
		["0123", "0123"],
	])("accepts %j as %j", (input, code) => {
		expect(parseShortLinkCode(input)).toEqual({ status: "valid", code });
	});

	it.each([
		["", "too-short"],
		["abc", "too-short"],
		["  ab  ", "too-short"],
		["a".repeat(31), "too-long"],
		["a b c", "invalid-characters"],
		["abc_def", "invalid-characters"],
		["abc.def", "invalid-characters"],
		["mañana", "invalid-characters"],
		["café", "invalid-characters"],
		["abcd😀", "invalid-characters"],
		["-abcd", "bad-hyphen"],
		["abcd-", "bad-hyphen"],
		["ab--cd", "bad-hyphen"],
		["kode", "reserved"],
		["KODE", "reserved"],
		["  Admin ", "reserved"],
		["api", "reserved"],
	])("refuses %j as %s", (input, reason) => {
		expect(parseShortLinkCode(input)).toEqual({ status: "invalid", reason });
	});

	it.each([
		"kode",
		"kodeeus",
		"admin",
		"api",
		"app",
		"www",
		"salatu",
		"laguntza",
		"help",
		"login",
		"sartu",
		"esteka-etenda",
		"esteka-blokeatuta",
		"berria",
	])("reserves %s", (word) => {
		expect(RESERVED_CODES).toContain(word);
		expect(parseShortLinkCode(word.toUpperCase())).toEqual({
			status: "invalid",
			reason: "reserved",
		});
	});
});

/** A chosen code that must be valid. */
function chosen(input: string): ShortLinkCode {
	const parsed = parseShortLinkCode(input);
	if (parsed.status === "invalid") {
		throw new Error(`${input} was refused as ${parsed.reason}`);
	}
	return parsed.code;
}

describe("qrUrlOf", () => {
	const ALPHANUMERIC = /^[0-9A-Z $%*+\-./:]+$/u;

	it("writes the address in capitals", () => {
		expect(qrUrlOf(chosen("abc-234"))).toBe("HTTPS://KODE.EUS/Q/ABC-234");
	});

	it("uses only QR alphanumeric characters, for a random code", () => {
		expect(qrUrlOf(drawShortLinkCode(values(3, 9, 12, 20, 27, 30)))).toMatch(ALPHANUMERIC);
	});

	it("uses only QR alphanumeric characters, for a chosen code with hyphens and digits", () => {
		expect(qrUrlOf(chosen("a-1-b-2-9"))).toMatch(ALPHANUMERIC);
	});
});
