import { describe, expect, it } from "vitest";

import { escapeText } from "../escape-text";

describe("escapeText", () => {
	it.each([
		[String.raw`a\b`, String.raw`a\\b`],
		["a,b", String.raw`a\,b`],
		["a;b", String.raw`a\;b`],
		["a\nb", String.raw`a\nb`],
		["a\r\nb", String.raw`a\nb`],
		["a\rb", String.raw`a\nb`],
	])("escapes %j as %s", (raw, escaped) => {
		expect(escapeText(raw)).toBe(escaped);
	});

	it("escapes a backslash before what it adds, so nothing is escaped twice", () => {
		expect(escapeText(String.raw`\;`)).toBe(String.raw`\\\;`);
	});

	it("keeps colons, accents and emoji as they are", () => {
		expect(escapeText("Goñi: 10:30 ☕")).toBe("Goñi: 10:30 ☕");
	});
});
