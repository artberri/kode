import { cp, mkdir, readdir } from "node:fs/promises";
import path from "node:path";

// The design-system artifact's hand-written files (design-system/) and the site's fonts, copied into
// the build as they are.

/** What the artifact gets from design-system/ as it is: the build's own inputs stay behind. */
const CONTENT = ["README.md", "tokens.json", "assets", "components"];
/**
 * The site's font files and their licences, copied from where the site loads them, so the repo
 * holds one copy (ASSETS.md).
 */
const FONTS = [
	"unbounded-latin-wght-normal.woff2",
	"OFL-unbounded.txt",
	"dm-sans-latin-wght-normal.woff2",
	"OFL-dm-sans.txt",
];
/** A preview folder that shows no component: the brand book's cover. */
const NOT_COMPONENTS = new Set(["Cover"]);

/**
 * Each component folder (its README and preview) must have its component in the bundle, or the
 * artifact would show a card for something that doesn't exist. Returns the folders: the catalogue
 * lists only the components that have one, and the rest are parts another preview shows.
 */
export async function checkComponentFolders(
	content: string,
	components: readonly string[],
): Promise<ReadonlySet<string>> {
	const folders = await readdir(path.join(content, "components"), { withFileTypes: true }).catch(
		() => [],
	);
	const names = folders
		.filter((folder) => folder.isDirectory() && !NOT_COMPONENTS.has(folder.name))
		.map((folder) => folder.name);
	const stray = names.filter((name) => !components.includes(name));
	if (stray.length > 0) {
		throw new Error(
			`design-system/components/ has folders for no bundled component: ${stray.join(", ")}.`,
		);
	}
	return new Set(names);
}

/** Copies the hand-written files that exist, and the fonts, into the output, as they are. */
export async function copyContent(root: string, content: string, outDir: string): Promise<void> {
	await mkdir(path.join(outDir, "fonts"), { recursive: true });
	await Promise.all([
		...FONTS.map(async (font) => {
			await cp(path.join(root, "src/app/fonts", font), path.join(outDir, "fonts", font));
		}),
		...CONTENT.map(async (entry) => {
			await cp(path.join(content, entry), path.join(outDir, entry), {
				recursive: true,
			}).catch((error: unknown) => {
				if (!(error instanceof Error && "code" in error && error.code === "ENOENT"))
					throw error;
			});
		}),
	]);
}
