import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import * as Entry from "../../../design-system/entry";
import {
	type ArtifactPage,
	normalise,
	openArtifactPage,
	openPreview,
	renderOnPage,
} from "../__testing__/artifact-page";
import { elementOf, isComponentName, PARTS } from "../__testing__/component-props";
import { buildDesignSystem } from "../build.mts";

const MB = 1024 * 1024;
const EXPORTS = Object.keys(Entry).toSorted();
const NAMES = EXPORTS.filter((name) => isComponentName(name));
const LIBRARIES = ["components/lib/react.js", "components/lib/react-dom.js"];
const FONTS = ["unbounded-latin-wght-normal.woff2", "dm-sans-latin-wght-normal.woff2"];
// Every component's preview folder: the cover has no component.
const PREVIEWS = (await readdir("design-system/components", { withFileTypes: true }))
	.filter((entry) => entry.isDirectory() && entry.name !== "Cover")
	.map((entry) => entry.name);
const FOLDERS = new Set(PREVIEWS);

function ignore(): void {
	// A stand-in that does nothing.
}

// QrSticker and TicketCard draw their code with qrcode-generator, which the page loads from a
// CDN; this stands in for it with a code that is all dark modules.
function qrcode() {
	return {
		addData: ignore,
		make: ignore,
		getModuleCount: () => 21,
		isDark: () => true,
	};
}

let outDir = "";
let bundle = "";
let css = "";
let declarations = "";
let libraries: string[] = [];
let order: string[] = [];
let page: ArtifactPage;
let closePage = async () => {
	// Nothing open yet.
};

beforeAll(async () => {
	outDir = await mkdtemp(path.join(tmpdir(), "kode-design-system-"));
	await buildDesignSystem({ outDir });
	const read = async (file: string) => await readFile(path.join(outDir, file), "utf8");
	[bundle, css, declarations, ...libraries] = await Promise.all([
		read("components/bundle.js"),
		read("components/bundle.css"),
		read("components/index.d.ts"),
		...LIBRARIES.map(async (file) => await read(file)),
	]);
	({ page, close: closePage } = openArtifactPage([...libraries, bundle]));
	// The entry's names in the order it lists them, which the header keeps for the catalogue.
	const entry = await readFile("design-system/entry.ts", "utf8");
	order = [...entry.matchAll(/^export \{([^}]*)\}/gmu)].flatMap(([, names = ""]) =>
		names.split(",").map((name) => name.trim()),
	);
}, 120_000);

afterAll(async () => {
	await closePage();
	await rm(outDir, { recursive: true, force: true });
});

describe("the built bundle", () => {
	it("has an entry in the props table for every export", () => {
		expect(NAMES).toEqual(EXPORTS);
	});

	it("starts with a header that lists every export with a folder, in the entry's order", () => {
		const firstLine = bundle.slice(0, bundle.indexOf("\n"));
		expect(firstLine).toMatch(/^\/\* @ds-bundle: \{.*\} \*\/$/u);
		const header: unknown = JSON.parse(
			firstLine.slice("/* @ds-bundle: ".length, -" */".length),
		);
		expect(order.toSorted()).toEqual(NAMES);
		expect(header).toStrictEqual({
			format: 4,
			namespace: "Kode",
			components: order.filter((name) => FOLDERS.has(name)).map((name) => ({ name })),
		});
	});

	it("leaves out of the header only the parts another component's preview shows", () => {
		const withoutFolder = NAMES.filter((name) => !FOLDERS.has(name));
		expect(withoutFolder).toStrictEqual(Object.keys(PARTS).toSorted());
		expect(Object.values(PARTS).every((parent) => FOLDERS.has(parent))).toBe(true);
	});

	it("puts every component on window.Kode", () => {
		expect(Object.keys(page.Kode).toSorted()).toEqual(NAMES);
	});

	it.each(NAMES)("renders %s as the source component does", (name) => {
		const source = renderToStaticMarkup(elementOf({ h: createElement, ui: Entry }, name));
		expect(normalise(page, renderOnPage(page, name))).toBe(normalise(page, source));
	});

	it("is one classic script within the format's size", () => {
		expect(bundle).not.toMatch(/^\s*(?:import|export)\b/mu);
		expect(bundle).not.toMatch(/\bimport\s*\(|\brequire\s*\(/u);
		expect(bundle.length).toBeLessThanOrEqual(6 * MB);
	});

	it("reaches no network", () => {
		expect(bundle).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/u);
	});

	it("declares every component in one index.d.ts with no imports between files", () => {
		for (const name of NAMES) expect(declarations).toContain(`export declare function ${name}`);
		expect(declarations).not.toMatch(/from\s+["'](?:\.{1,2}|@)\//u);
	});
});

describe("the built scripts", () => {
	it.each([...LIBRARIES, "components/bundle.js"])(
		"can inline %s: no literal </script or <!--",
		async (file) => {
			const script = await readFile(path.join(outDir, file), "utf8");
			expect(script).not.toMatch(/<\/script/iu);
			expect(script).not.toContain("<!--");
		},
	);

	it.each(LIBRARIES)("keeps %s within 2 MB", async (file) => {
		expect((await stat(path.join(outDir, file))).size).toBeLessThanOrEqual(2 * MB);
	});
});

describe("the built stylesheet", () => {
	it.each(["Unbounded", "DM Sans"])("self-hosts %s", (family) => {
		expect(css).toMatch(new RegExp(`@font-face\\s*\\{[^}]*font-family:\\s*"${family}"`, "u"));
	});

	it("sets the variables the theme's families read", () => {
		expect(css).toMatch(/--font-unbounded:\s*"Unbounded"/u);
		expect(css).toMatch(/--font-dm-sans:\s*"DM Sans"/u);
	});

	it("loads nothing from another origin", () => {
		expect(css).not.toMatch(/url\(\s*["']?(?:https?:)?\/\//u);
		expect(css).not.toMatch(/@import/u);
	});

	it.each(FONTS)("comes with %s", async (font) => {
		expect(css).toContain(`url("../fonts/${font}")`);
		expect((await stat(path.join(outDir, "fonts", font))).isFile()).toBe(true);
	});

	it("has the layout helpers the previews use", () => {
		expect(css).toContain(".kd-stack");
		expect(css).toContain(".kd-row");
	});
});

describe("the hand-written files", () => {
	it.each([
		"README.md",
		"tokens.json",
		"assets/Logos/README.md",
		"components/Cover/preview.html",
		"components/Button/README.md",
		"components/Button/preview.html",
	])("copies %s from design-system/ as it is", async (file) => {
		const [built, source] = await Promise.all([
			readFile(path.join(outDir, file), "utf8"),
			readFile(path.join("design-system", file), "utf8"),
		]);
		expect(built).toBe(source);
	});

	it.each(["entry.ts", "tsconfig.json", "bundle.css", "fonts.css", "preview.css"])(
		"leaves the build's own %s out",
		async (file) => {
			await expect(stat(path.join(outDir, file))).rejects.toThrow(/ENOENT/u);
		},
	);
});

describe("the fonts", () => {
	it.each([
		"unbounded-latin-wght-normal.woff2",
		"OFL-unbounded.txt",
		"dm-sans-latin-wght-normal.woff2",
		"OFL-dm-sans.txt",
	])("copies %s from src/app/fonts/, the site's one copy", async (font) => {
		const [built, source] = await Promise.all([
			readFile(path.join(outDir, "fonts", font)),
			readFile(path.join("src/app/fonts", font)),
		]);
		expect(built.equals(source)).toBe(true);
	});
});

describe("the previews", () => {
	it.each(PREVIEWS)("renders %s's preview with the built bundle and no error", async (name) => {
		const html = await readFile(path.join(outDir, "components", name, "preview.html"), "utf8");
		const preview = await openPreview([...libraries, bundle], html, { qrcode });
		expect(preview.errors).toStrictEqual([]);
		expect(preview.root).not.toBe("");
	});
});

describe("a build from a broken entry", () => {
	it("fails naming a component the entry lists but src/shared/ui doesn't export", async () => {
		const dir = await mkdtemp(path.join(tmpdir(), "kode-design-system-entry-"));
		const entry = path.join(dir, "entry.ts");
		const button = path.resolve("src/shared/ui/button.tsx");
		await writeFile(entry, `export { Button, Nonexistent } from ${JSON.stringify(button)};\n`);
		await expect(buildDesignSystem({ outDir: dir, entry })).rejects.toThrow(/Nonexistent/u);
		await rm(dir, { recursive: true, force: true });
	});
});

describe("a build with a component folder the bundle doesn't have", () => {
	it("fails naming the folder", async () => {
		const dir = await mkdtemp(path.join(tmpdir(), "kode-design-system-content-"));
		await mkdir(path.join(dir, "components/Cover"), { recursive: true });
		await mkdir(path.join(dir, "components/Button"), { recursive: true });
		await mkdir(path.join(dir, "components/Carousel"), { recursive: true });
		await writeFile(path.join(dir, "components/Carousel/README.md"), "# Carousel\n");
		await expect(
			buildDesignSystem({ outDir: path.join(dir, "out"), content: dir }),
		).rejects.toThrow(/Carousel/u);
		await rm(dir, { recursive: true, force: true });
	});
});
