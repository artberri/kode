// The review page for one screenshot run: every shot, its widths side by side, in one
// self-contained HTML file beside the PNGs, so a person checks the whole run in one place.

/** One screenshot on disk, relative to the run's folder. */
export interface Shot {
	/** The state it shows, as the flow named it. */
	readonly name: string;
	readonly width: number;
	readonly file: string;
}

/** What the run saw go wrong in the page: console errors and uncaught exceptions. */
export interface RunInfo {
	readonly title: string;
	readonly target: string;
	readonly errors: readonly string[];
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

/** Shots grouped by name, in the order each name was first shot, each group by width. */
export function groupShots(shots: readonly Shot[]): [string, Shot[]][] {
	const groups = new Map<string, Shot[]>();
	for (const shot of shots) {
		groups.set(shot.name, [...(groups.get(shot.name) ?? []), shot]);
	}
	return [...groups].map(([name, group]) => [name, group.toSorted((a, b) => a.width - b.width)]);
}

/** The page: a section per state, its widths side by side, each linking to the full-size PNG. */
export function contactSheet(shots: readonly Shot[], { title, target, errors }: RunInfo): string {
	const sections = groupShots(shots)
		.map(
			([name, group]) => `<section>
<h2>${escapeHtml(name)}</h2>
<div class="row">
${group
	.map(
		(shot) =>
			`<figure><a href="${escapeHtml(shot.file)}"><img src="${escapeHtml(shot.file)}" width="${String(displayWidth(shot.width))}" alt="${escapeHtml(shot.name)}, ${String(shot.width)} px wide" loading="lazy"></a><figcaption>${String(shot.width)} px</figcaption></figure>`,
	)
	.join("\n")}
</div>
</section>`,
		)
		.join("\n");
	const problems =
		errors.length === 0
			? '<p class="ok">No console errors or uncaught exceptions.</p>'
			: `<details open class="errors"><summary>${String(errors.length)} console errors or uncaught exceptions</summary><ul>${errors.map((error) => `<li><code>${escapeHtml(error)}</code></li>`).join("")}</ul></details>`;
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
body { font: 15px/1.4 system-ui, sans-serif; margin: 24px; background: #f4f4f5; color: #18181b; }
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
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p class="target">${escapeHtml(target)}</p>
${problems}
${sections}
</body>
</html>
`;
}
