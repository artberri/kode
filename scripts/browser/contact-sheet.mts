// The review page for one screenshot run: every shot, its widths side by side, in one
// self-contained HTML file beside the PNGs, so a person checks the whole run in one place.

/** One screenshot on disk, relative to the run's folder. */
export interface Shot {
	/** The state it shows, as the flow named it. */
	readonly name: string;
	/** Which `shot()` call took it, from 1: two calls with the same name stay two states. */
	readonly step: number;
	readonly width: number;
	readonly file: string;
}

/** What the run saw go wrong in the page: console errors and uncaught exceptions. */
export interface RunInfo {
	readonly title: string;
	readonly target: string;
	readonly errors: readonly string[];
	/**
	 * Console errors from Next's dev tools, which only `next dev` loads: the policy's `style-src
	 * 'self'` blocks the inline styles of their overlay. Counted apart, since the app made none.
	 */
	readonly devToolsErrors: number;
}

/** Each distinct error once, with how many times it happened, most frequent first. */
export function countErrors(errors: readonly string[]): [string, number][] {
	const counts = new Map<string, number>();
	for (const error of errors) {
		counts.set(error, (counts.get(error) ?? 0) + 1);
	}
	return [...counts].toSorted((a, b) => b[1] - a[1]);
}

const ESCAPES: Readonly<Record<string, string>> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

function escapeHtml(text: string): string {
	return text.replaceAll(/[&<>"']/gu, (character) => ESCAPES[character] ?? character);
}

/** How wide a shot shows on the page: a phone at its real width, anything wider at half. */
export function displayWidth(width: number): number {
	return width <= 640 ? width : Math.round(width / 2);
}

/** Shots grouped by the `shot()` call that took them, in order, each group by width. */
export function groupShots(shots: readonly Shot[]): [string, Shot[]][] {
	const groups = new Map<number, Shot[]>();
	for (const shot of shots) {
		groups.set(shot.step, [...(groups.get(shot.step) ?? []), shot]);
	}
	return [...groups.values()].map((group) => [
		group[0]?.name ?? "",
		group.toSorted((a, b) => a.width - b.width),
	]);
}

/** One state's shots, its widths side by side, each linking to the full-size PNG. */
function stateSection(name: string, group: readonly Shot[]): string {
	const figures = group
		.map(
			(shot) =>
				`<figure><a href="${escapeHtml(shot.file)}"><img src="${escapeHtml(shot.file)}" width="${String(displayWidth(shot.width))}" alt="${escapeHtml(shot.name)}, ${String(shot.width)} px wide" loading="lazy"></a><figcaption>${String(shot.width)} px</figcaption></figure>`,
		)
		.join("\n");
	return `<section>\n<h2>${escapeHtml(name)}</h2>\n<div class="row">\n${figures}\n</div>\n</section>`;
}

/** What went wrong in the page: the app's errors, each once with its count, then the dev tools'. */
function errorsSection(errors: readonly string[], devToolsErrors: number): string {
	const counted = countErrors(errors);
	const items = counted
		.map(
			([error, count]) =>
				`<li>${count > 1 ? `<strong>×${String(count)}</strong> ` : ""}<code>${escapeHtml(error)}</code></li>`,
		)
		.join("");
	const app =
		counted.length === 0
			? '<p class="ok">No console errors or uncaught exceptions from the app.</p>'
			: `<details open class="errors"><summary>${String(errors.length)} console errors or uncaught exceptions from the app</summary><ul>${items}</ul></details>`;
	const devTools =
		devToolsErrors === 0
			? ""
			: `\n<p class="note">${String(devToolsErrors)} more from Next's dev tools, left out: under <code>next dev</code> the policy blocks the inline styles of their overlay. The app's own pages make none.</p>`;
	return app + devTools;
}

const STYLE = `body { font: 15px/1.4 system-ui, sans-serif; margin: 24px; background: #f4f4f5; color: #18181b; }
h1 { font-size: 20px; margin: 0 0 4px; }
.target { color: #52525b; margin: 0 0 16px; }
section { background: #fff; border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin: 16px 0; }
h2 { font-size: 16px; margin: 0 0 12px; }
.row { display: flex; gap: 24px; align-items: flex-start; overflow-x: auto; }
figure { margin: 0; flex: none; }
img { display: block; height: auto; border: 1px solid #d4d4d8; }
figcaption { color: #52525b; font-size: 13px; margin-top: 4px; }
.ok { color: #166534; }
.errors { color: #991b1b; }
.note { color: #52525b; }`;

/** The page: what went wrong, then a section per state. */
export function contactSheet(
	shots: readonly Shot[],
	{ title, target, errors, devToolsErrors }: RunInfo,
): string {
	const sections = groupShots(shots)
		.map(([name, group]) => stateSection(name, group))
		.join("\n");
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
${STYLE}
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p class="target">${escapeHtml(target)}</p>
${errorsSection(errors, devToolsErrors)}
${sections}
</body>
</html>
`;
}
