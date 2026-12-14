import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import tokens from "../../../design-system/tokens.json" with { type: "json" };

// design-system/tokens.json is written by hand, for its usage notes; the site's tokens are the
// `@theme` in globals.css. This keeps the two in step: a colour, spacing, radius or stroke that
// differs, or exists in only one of them, fails here.

interface Token {
	readonly name: string;
	readonly value: string | Readonly<Record<string, string>>;
}

const css = readFileSync("src/app/globals.css", "utf8");
const theme = /@theme\s*\{([^}]*)\}/u.exec(css)?.[1] ?? "";

/** Every `--name: value;` in `@theme` whose name starts with the prefix, without it. */
function themeValues(prefix: string): Record<string, string> {
	const entries = [...theme.matchAll(/^\s*--([\w-]+):\s*([^;]+);/gmu)]
		.filter(([, name = ""]) => name.startsWith(prefix) && name !== `${prefix}*`)
		.map(([, name = "", value = ""]): [string, string] => [
			name.slice(prefix.length),
			value.trim().toLowerCase(),
		]);
	return Object.fromEntries(entries);
}

/** A family's tokens as name to value, in the first theme for colours. */
function tokenValues(
	list: readonly Token[],
	rename: (name: string) => string,
): Record<string, string> {
	const firstTheme = tokens.color.themes[0]?.id ?? "";
	return Object.fromEntries(
		list.map(({ name, value }) => [
			rename(name),
			(typeof value === "string" ? value : (value[firstTheme] ?? "")).toLowerCase(),
		]),
	);
}

describe("design-system/tokens.json and the @theme in globals.css", () => {
	it("have the same colours", () => {
		expect(tokenValues(tokens.color.tokens, (name) => name)).toStrictEqual(
			themeValues("color-"),
		);
	});

	it("have the same spacing", () => {
		expect(tokenValues(tokens.spacing.tokens, (name) => name)).toStrictEqual(
			themeValues("spacing-"),
		);
	});

	it("have the same radii", () => {
		expect(
			tokenValues(tokens.radius.tokens, (name) => name.replace(/^radius-/u, "")),
		).toStrictEqual(themeValues("radius-"));
	});

	it("have the same strokes", () => {
		// The focus ring is an outline, not a border: `stroke-focus` is `--outline-width-focus`.
		const strokes = { ...themeValues("border-width-"), ...themeValues("outline-width-") };
		expect(
			tokenValues(tokens.stroke.tokens, (name) => name.replace(/^stroke-/u, "")),
		).toStrictEqual(strokes);
	});
});

describe("the design system's fonts", () => {
	it.each([
		["Unbounded", "fonts/unbounded-latin-wght-normal.woff2"],
		["DM Sans", "fonts/dm-sans-latin-wght-normal.woff2"],
	])("lists %s in type.fonts as %s, a file the build copies from src/app/", (family, file) => {
		expect(
			tokens.type.fonts.map((font) => ({ family: font.family, file: font.file })),
		).toContainEqual({
			family,
			file,
		});
		expect(readFileSync(path.join("src/app", file)).length).toBeGreaterThan(0);
	});
});
