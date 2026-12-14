import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { build, type BuildOptions as EsbuildOptions, type Plugin } from "esbuild";
import reactPackage from "react/package.json" with { type: "json" };

import { buildDeclarations } from "./declarations.mts";
import { run } from "./run.mts";

// Builds the design-system artifact's generated files from the repo (docs/decisions, design system
// built from code): `components/bundle.js` from the components design-system/entry.ts exports,
// `components/lib/` with the React the bundle runs on, `components/bundle.css` from their
// Tailwind classes, `components/index.d.ts` from their types, and the fonts the stylesheet names.
// `bun run design-system:build` writes them to .design-system/, which is gitignored.

const ROOT = path.resolve(import.meta.dirname, "../..");
const SOURCES = path.join(ROOT, "design-system");
const BIN = path.join(ROOT, "node_modules/.bin");
const NAMESPACE = "Kode";
/** What the artifact gets from design-system/ as it is: the build's own inputs stay behind. */
const CONTENT = ["README.md", "tokens.json", "assets", "components", "fonts"];
/** A preview folder that shows no component: the brand book's cover. */
const NOT_COMPONENTS = new Set(["Cover"]);

export interface BuildOptions {
	/** The folder that stands for the artifact's `project/`. */
	readonly outDir: string;
	/** The entry to bundle: design-system/entry.ts unless a test gives another. */
	readonly entry?: string;
	/** The hand-written files to copy: design-system/ unless a test gives another folder. */
	readonly content?: string;
}

export async function buildDesignSystem({
	outDir,
	entry = path.join(SOURCES, "entry.ts"),
	content = SOURCES,
}: BuildOptions): Promise<void> {
	const components = await listComponents(entry);
	await checkComponentFolders(content, components);
	await mkdir(path.join(outDir, "components/lib"), { recursive: true });
	await copyContent(content, outDir);
	await Promise.all([
		bundleComponents(entry, components, path.join(outDir, "components/bundle.js")),
		bundleReact(path.join(outDir, "components/lib")),
		buildStylesheet(path.join(outDir, "components/bundle.css")),
		buildDeclarations(ROOT, path.join(outDir, "components/index.d.ts")),
	]);
	await checkInlinable(outDir);
}

/**
 * Each component folder (its README and preview) must have its component in the bundle, or the
 * artifact would show a card for something that doesn't exist.
 */
async function checkComponentFolders(
	content: string,
	components: readonly string[],
): Promise<void> {
	const folders = await readdir(path.join(content, "components"), { withFileTypes: true }).catch(
		() => [],
	);
	const stray = folders
		.filter((folder) => folder.isDirectory() && !NOT_COMPONENTS.has(folder.name))
		.map((folder) => folder.name)
		.filter((name) => !components.includes(name));
	if (stray.length > 0) {
		throw new Error(
			`design-system/components/ has folders for no bundled component: ${stray.join(", ")}.`,
		);
	}
}

/** Copies the hand-written files that exist into the output, as they are. */
async function copyContent(content: string, outDir: string): Promise<void> {
	await Promise.all(
		CONTENT.map(async (entry) => {
			await cp(path.join(content, entry), path.join(outDir, entry), {
				recursive: true,
			}).catch((error: unknown) => {
				if (!(error instanceof Error && "code" in error && error.code === "ENOENT"))
					throw error;
			});
		}),
	);
}

const COMMON: EsbuildOptions = {
	bundle: true,
	format: "iife",
	platform: "browser",
	target: "es2022",
	minify: true,
	legalComments: "eof",
	define: { "process.env.NODE_ENV": '"production"' },
	logLevel: "silent",
};

/**
 * esbuild's `globalName` declares a top-level `var`, which a script in strict mode, as these are,
 * doesn't put on `window` when it runs through `eval`; the assignment does, wherever it runs.
 */
function assignGlobal(name: string): Pick<EsbuildOptions, "globalName" | "footer"> {
	return { globalName: name, footer: { js: `window.${name} = ${name};` } };
}

/**
 * The entry's exports, in the order the entry lists them. esbuild drops a name the entry re-exports
 * from a TypeScript module that doesn't have it, as it could be a type, so a name the entry lists
 * and the bundle lacks fails here. The metafile lists the names sorted, so the order comes from
 * where each one appears in the entry.
 */
async function listComponents(entry: string): Promise<string[]> {
	const result = await build({
		entryPoints: [entry],
		bundle: true,
		write: false,
		format: "esm",
		packages: "external",
		outdir: path.join(tmpdir(), "kode-design-system-exports"),
		tsconfig: path.join(ROOT, "tsconfig.json"),
		logLevel: "silent",
	});
	// The metafile still lists a dropped name; the output's closing `export { … }` doesn't.
	const output = result.outputFiles[0]?.text ?? "";
	const exported = /export\s*\{([^}]*)\};?\s*$/u.exec(output)?.[1] ?? "";
	const names = exported
		.split(",")
		.map(
			(name) =>
				name
					.trim()
					.split(/\s+as\s+/u)
					.at(-1) ?? "",
		)
		.filter((name) => name !== "");
	const source = await readFile(entry, "utf8");
	const listed = [...source.matchAll(/^export\s*\{([^}]*)\}/gmu)].flatMap(([, list = ""]) =>
		list
			.split(",")
			.map((name) => name.trim())
			.filter((name) => name !== ""),
	);
	const missing = listed.filter((name) => !names.includes(name));
	if (missing.length > 0) {
		throw new Error(`${entry} lists what its modules don't export: ${missing.join(", ")}.`);
	}
	const position = (name: string) => source.search(new RegExp(`\\b${name}\\b`, "u"));
	return names.toSorted((a, b) => position(a) - position(b));
}

/** Resolves the named packages to the globals the page's library files define. */
function pageGlobals(globals: Readonly<Record<string, string>>): Plugin {
	// The package names hold no character a regular expression treats specially. esbuild hands its
	// filters to Go, which has no `u` flag.
	// oxlint-disable-next-line eslint/require-unicode-regexp -- Go's regular expressions refuse the flag
	const filter = new RegExp(`^(?:${Object.keys(globals).join("|")})$`);
	return {
		name: "page-globals",
		setup(builder) {
			builder.onResolve({ filter }, (args) => ({
				path: args.path,
				namespace: "page-global",
			}));
			// oxlint-disable-next-line eslint/require-unicode-regexp -- Go's regular expressions refuse the flag
			builder.onLoad({ filter: /.*/, namespace: "page-global" }, (args) => ({
				contents: `module.exports = window.${globals[args.path] ?? ""};`,
				loader: "js",
			}));
		},
	};
}

/**
 * One classic script that assigns `window.Kode`, as the artifact's format asks. `react` and
 * `react-dom` come from the page's globals, so the bundle shares the page's one React;
 * `react/jsx-runtime` is bundled, as React 19's production runtime imports nothing.
 */
async function bundleComponents(
	entry: string,
	components: readonly string[],
	outfile: string,
): Promise<void> {
	const header = {
		format: 4,
		namespace: NAMESPACE,
		components: components.map((name) => ({ name })),
	};
	await build({
		...COMMON,
		entryPoints: [entry],
		outfile,
		...assignGlobal(NAMESPACE),
		tsconfig: path.join(ROOT, "tsconfig.json"),
		banner: { js: `/* @ds-bundle: ${JSON.stringify(header)} */` },
		plugins: [
			pageGlobals({
				react: "React",
				"react-dom": "ReactDOM",
				"react-dom/client": "ReactDOM",
			}),
		],
	});
}

/**
 * React 19 ships no UMD build, so the page's two library files are built here from the installed
 * packages: `window.React`, and `window.ReactDOM` with `react-dom/client` merged in, on that same
 * React.
 */
async function bundleReact(libDir: string): Promise<void> {
	const { version } = reactPackage;
	const banner = (name: string) => ({
		js: `/* ${name} ${version} (MIT), built for the KODE design system. */`,
	});
	await Promise.all([
		build({
			...COMMON,
			stdin: {
				contents: 'module.exports = require("react");',
				resolveDir: ROOT,
				loader: "js",
			},
			outfile: path.join(libDir, "react.js"),
			...assignGlobal("React"),
			banner: banner("React"),
		}),
		build({
			...COMMON,
			stdin: {
				contents:
					'module.exports = Object.assign({}, require("react-dom"), require("react-dom/client"));',
				resolveDir: ROOT,
				loader: "js",
			},
			outfile: path.join(libDir, "react-dom.js"),
			...assignGlobal("ReactDOM"),
			banner: banner("React DOM"),
			plugins: [pageGlobals({ react: "React" })],
		}),
	]);
}

/**
 * Tailwind over design-system/bundle.css, run in an empty folder so its automatic source detection
 * finds nothing and only the `@source` it names is scanned; then the fonts and the previews'
 * helpers, as they are.
 */
async function buildStylesheet(outfile: string): Promise<void> {
	const work = await mkdtemp(path.join(tmpdir(), "kode-design-system-css-"));
	try {
		const compiled = path.join(work, "tailwind.css");
		await run(
			path.join(BIN, "tailwindcss"),
			["--input", path.join(SOURCES, "bundle.css"), "--output", compiled, "--minify"],
			work,
		);
		const parts = await Promise.all([
			readFile(compiled, "utf8"),
			readFile(path.join(SOURCES, "fonts.css"), "utf8"),
			readFile(path.join(SOURCES, "preview.css"), "utf8"),
		]);
		await writeFile(outfile, parts.join("\n"));
	} finally {
		await rm(work, { recursive: true, force: true });
	}
}

/** The page inlines these files, so a literal `</script` or `<!--` would end or escape them. */
async function checkInlinable(outDir: string): Promise<void> {
	const files = [
		"components/bundle.js",
		"components/lib/react.js",
		"components/lib/react-dom.js",
	];
	const codes = await Promise.all(
		files.map(async (file) => await readFile(path.join(outDir, file), "utf8")),
	);
	const broken = files.filter((_file, index) => {
		const code = codes[index] ?? "";
		return /<\/script/iu.test(code) || code.includes("<!--");
	});
	if (broken.length > 0) {
		throw new Error(
			`${broken.join(", ")}: a literal </script or <!--, which would break the page.`,
		);
	}
}

if (import.meta.main) {
	const outDir = path.join(ROOT, ".design-system");
	await rm(outDir, { recursive: true, force: true });
	await buildDesignSystem({ outDir });
}
