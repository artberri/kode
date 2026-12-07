import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { type BrowserContext, chromium, type Page } from "playwright-core";

import { contactSheet, type Shot } from "./contact-sheet.mts";

// Screenshots of the running app in a headless Chrome, at phone and desktop widths, into one folder
// with an index.html to review them in. Run `bun run screenshots -- --help` for its options; the
// run-app skill says how to use it. It drives the Chrome installed on the machine
// (`channel: "chrome"`) or CHROME_PATH, so playwright-core downloads no browser.

/** Which server it talks to: `bun run dev` on Node, or `bun run preview`, the real Worker. */
type Target = "dev" | "preview";

/** The two hosts the app answers on (docs/decisions/0008-app-subdomain-same-app.md). */
type Host = "site" | "app";

/** What a flow file's default export gets: the page, and how to move it and shoot it. */
export interface Flow {
	/** The Playwright page, at the first width. */
	readonly page: Page;
	/** Opens `path` on a host, the site by default, and waits for the page to load. */
	readonly go: (path: string, host?: Host) => Promise<void>;
	/** Screenshots the page as it is, at every width, full length, under `name`. */
	readonly shot: (name: string) => Promise<void>;
	/** The base URL of a host on this target, such as `http://app.localhost:3000`. */
	readonly url: (host: Host) => string;
}

const USAGE = `Usage: bun run screenshots -- [options] <path | app:path | flow.mts>...

  /path           a site page, such as /
  app:/path       a dashboard page, such as app:/hasi-saioa
  flow.mts        a file whose default export drives the page: async ({ page, go, shot }) => {...}

Options:
  --target dev|preview   the server to shoot (default dev)
  --port <port>          its port (default 3000 for dev, 8787 for preview)
  --widths <list>        widths in px, comma-separated (default 390,1280)
  --out <dir>            the folder for the run (default a new one in the system's temp folder)
  --title <text>         the review page's title
`;

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		target: { type: "string", default: "dev" },
		port: { type: "string" },
		widths: { type: "string", default: "390,1280" },
		out: { type: "string" },
		title: { type: "string" },
		help: { type: "boolean", default: false },
	},
});

if (values.help || positionals.length === 0) {
	process.stdout.write(USAGE);
	process.exit(values.help ? 0 : 1);
}

const target: Target = values.target === "preview" ? "preview" : "dev";
const port = values.port ?? (target === "dev" ? "3000" : "8787");
const widths = values.widths.split(",").map(Number);
const stamp = new Date().toISOString().replaceAll(/[:.]/gu, "-");
const out = resolve(values.out ?? join(tmpdir(), "kode-screenshots", stamp));
const title = values.title ?? `KODE screenshots, ${stamp}`;

/** The preview answers on the production host names, which Chrome sends to 127.0.0.1. */
const HOST_NAMES: Readonly<Record<Target, Record<Host, string>>> = {
	dev: { site: "localhost", app: "app.localhost" },
	preview: { site: "kode.eus", app: "app.kode.eus" },
};

function url(host: Host): string {
	return `http://${HOST_NAMES[target][host]}:${port}`;
}

/**
 * The preview is plain HTTP on a host Chrome doesn't treat as secure, so it would drop every
 * `Secure` cookie, the sign-in flow's included. This takes the flag off on their way in, there
 * only; production and `bun run dev` (on *.localhost, which Chrome treats as secure) keep it.
 */
async function keepSecureCookiesOnPreview(context: BrowserContext): Promise<void> {
	await context.route(`http://*kode.eus:${port}/**`, async (route) => {
		const request = new URL(route.request().url());
		// Playwright fetches from Node, which Chrome's host mapping doesn't reach: name 127.0.0.1
		// outright, or the request would go to the production host of the same name.
		const local = new URL(request.pathname + request.search, `http://127.0.0.1:${port}`);
		const response = await route.fetch({
			url: local.href,
			headers: { ...route.request().headers(), host: request.host },
			maxRedirects: 0,
		});
		const headers: Record<string, string> = {};
		for (const { name, value } of response.headersArray()) {
			const kept =
				name.toLowerCase() === "set-cookie" ? value.replaceAll(/;\s*secure/giu, "") : value;
			headers[name] = headers[name] === undefined ? kept : `${headers[name]}\n${kept}`;
		}
		await route.fulfill({ response, headers });
	});
}

/** The function a flow file exports by default, or an error naming the file. */
function flowIn(loaded: unknown, name: string): (flow: Flow) => Promise<unknown> {
	const run: unknown =
		typeof loaded === "object" && loaded !== null && "default" in loaded
			? loaded.default
			: undefined;
	if (typeof run !== "function") {
		throw new TypeError(`${name} has no default export to run`);
	}
	return async (flow) => {
		const result: unknown = await Reflect.apply(run, undefined, [flow]);
		return result;
	};
}

const shots: Shot[] = [];
/** Each state's name in the order it was first shot, which numbers its files. */
const names: string[] = [];
const errors: string[] = [];
/** Console errors from Next's dev tools, counted apart from the app's (see `RunInfo`). */
let devToolsErrors = 0;

function writeSheet(): void {
	writeFileSync(
		join(out, "index.html"),
		contactSheet(shots, {
			title,
			target: `${target}, ${url("site")} and ${url("app")}`,
			errors,
			devToolsErrors,
		}),
	);
}

function slug(name: string): string {
	return (
		name
			.toLowerCase()
			.replaceAll(/[^\da-z]+/gu, "-")
			.replaceAll(/^-|-$/gu, "") || "home"
	);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
	...(process.env["CHROME_PATH"] === undefined
		? { channel: "chrome" }
		: { executablePath: process.env["CHROME_PATH"] }),
	args:
		target === "preview"
			? ["--host-resolver-rules=MAP kode.eus 127.0.0.1, MAP app.kode.eus 127.0.0.1"]
			: [],
});
try {
	const context = await browser.newContext({
		viewport: { width: widths[0] ?? 390, height: 900 },
	});
	if (target === "preview") {
		await keepSecureCookiesOnPreview(context);
	}
	const page = await context.newPage();
	page.on("console", (message) => {
		if (message.type() !== "error") return;
		if (message.location().url.includes("next-devtools")) {
			devToolsErrors += 1;
		} else {
			errors.push(message.text());
		}
	});
	page.on("pageerror", (error) => {
		errors.push(String(error));
	});
	const flow: Flow = {
		page,
		url,
		go: async (path, host = "site") => {
			await page.goto(url(host) + path, { waitUntil: "load" });
		},
		shot: async (name) => {
			const first = page.viewportSize() ?? { width: 390, height: 900 };
			if (!names.includes(name)) names.push(name);
			const number = String(names.indexOf(name) + 1).padStart(2, "0");
			for (const width of widths) {
				const file = `${number}-${slug(name)}-${String(width)}.png`;
				// oxlint-disable-next-line no-await-in-loop -- one width at a time, on the one page
				await page.setViewportSize({ width, height: 900 });
				// caret "initial": hiding the caret writes a style onto the focused field, which React,
				// still hydrating on `dev`, then reports as a mismatch the app never made.
				// oxlint-disable-next-line no-await-in-loop -- one width at a time, on the one page
				await page.screenshot({ path: join(out, file), fullPage: true, caret: "initial" });
				shots.push({ name, width, file });
			}
			await page.setViewportSize(first);
			writeSheet();
		},
	};
	for (const item of positionals) {
		if (/\.[cm]?[jt]s$/u.test(item)) {
			// oxlint-disable-next-line no-await-in-loop -- each flow runs on the page the last one left
			const run = flowIn(await import(pathToFileURL(resolve(item)).href), basename(item));
			// oxlint-disable-next-line no-await-in-loop -- each flow runs on the page the last one left
			await run(flow);
		} else {
			const [host, path] = item.startsWith("app:")
				? (["app", item.slice(4)] as const)
				: (["site", item] as const);
			// oxlint-disable-next-line no-await-in-loop -- one page at a time
			await flow.go(path, host);
			// oxlint-disable-next-line no-await-in-loop -- one page at a time
			await flow.shot(item);
		}
	}
} finally {
	writeSheet();
	await browser.close();
}
process.stdout.write(
	`${String(shots.length)} screenshots, ${String(errors.length)} page errors, ${String(devToolsErrors)} from Next's dev tools left out\nReview: ${join(out, "index.html")}\n`,
);
