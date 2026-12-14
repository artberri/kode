import { Window } from "happy-dom";
import type * as ReactModule from "react";
import type * as ReactDomModule from "react-dom";
import type * as ReactDomClientModule from "react-dom/client";

import { type ComponentName, type Components, elementOf } from "./component-props";

/** A page that loads the artifact's scripts, with the globals they define. */
export interface ArtifactPage {
	readonly React: typeof ReactModule;
	readonly ReactDOM: typeof ReactDomClientModule & Pick<typeof ReactDomModule, "flushSync">;
	readonly Kode: Components;
	readonly document: Document;
}

/**
 * Runs the scripts in a happy-dom window in order, each as a classic script, as the artifact's
 * page runs its library files and then the bundle.
 */
export function openArtifactPage(scripts: readonly string[]): {
	readonly page: ArtifactPage;
	readonly close: () => Promise<void>;
} {
	const window = new Window({ settings: { enableJavaScriptEvaluation: true } });
	for (const script of scripts) window.eval(script);
	return {
		// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the scripts define these globals, and the tests check what they render
		page: window as unknown as ArtifactPage,
		close: async () => {
			await window.happyDOM.close();
		},
	};
}

/** What a preview showed: what it logged as an error or threw, and the markup in its `#root`. */
export interface PreviewResult {
	readonly errors: readonly string[];
	readonly root: string;
}

/**
 * Opens a component's `preview.html` on a fresh page that has run the artifact's scripts, as the
 * artifact shows it: its body, then its inline scripts in order. A script it loads from another
 * origin doesn't run; `globals` stands in for what that script would define.
 */
export async function openPreview(
	scripts: readonly string[],
	html: string,
	globals: Readonly<Record<string, unknown>> = {},
): Promise<PreviewResult> {
	const window = new Window({
		settings: { enableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true },
	});
	const errors: string[] = [];
	window.console.error = (...args: unknown[]) => {
		errors.push(args.map(String).join(" "));
	};
	Object.assign(window, globals);
	for (const script of scripts) window.eval(script);
	const body = /<body>([\s\S]*)<\/body>/u.exec(html)?.[1] ?? "";
	const inline = [...body.matchAll(/<script>([\s\S]*?)<\/script>/gu)].map(
		([, code = ""]) => code,
	);
	window.document.body.innerHTML = body.replaceAll(/<script[\s\S]*?<\/script>/gu, "");
	for (const code of inline) {
		try {
			window.eval(code);
		} catch (error) {
			errors.push(String(error));
		}
	}
	// createRoot renders on a later task: let it commit before reading the page.
	await new Promise((resolve) => {
		setTimeout(resolve, 50);
	});
	const root = window.document.querySelector("#root")?.innerHTML ?? "";
	await window.happyDOM.close();
	return { errors, root };
}

/**
 * Renders a component of the bundle on the page, as a preview does, and returns its markup. The
 * client sets which option a select shows as a property, where the server writes an attribute, so
 * the markup carries it as the server does.
 */
export function renderOnPage(page: ArtifactPage, name: ComponentName): string {
	const container = page.document.createElement("div");
	const root = page.ReactDOM.createRoot(container);
	page.ReactDOM.flushSync(() => {
		root.render(elementOf({ h: page.React.createElement, ui: page.Kode }, name));
	});
	for (const option of container.querySelectorAll("option")) {
		if (option.selected) option.setAttribute("selected", "");
	}
	const html = container.innerHTML;
	root.unmount();
	return html;
}

/**
 * Serialises markup through the page's DOM, so a server render and a client render compare equal
 * when they describe the same elements: attributes in name order, as the two renderers set them in
 * different orders; style attributes as the DOM writes them; and `useId` values, which the two
 * renderers spell differently, numbered in the order they appear.
 */
export function normalise(page: ArtifactPage, html: string): string {
	const template = page.document.createElement("template");
	template.innerHTML = html;
	for (const element of template.content.querySelectorAll("*")) {
		const attributes = [...element.attributes].map(({ name, value }) => ({ name, value }));
		for (const { name } of attributes) element.removeAttribute(name);
		for (const { name, value } of attributes.toSorted((a, b) => a.name.localeCompare(b.name))) {
			element.setAttribute(name, name === "style" ? cssText(page, value) : value);
		}
	}
	const ids = new Map<string, string>();
	return template.innerHTML.replaceAll(/«[rR][^»]*»|_[rR]_[0-9a-zA-Z]*_/gu, (id) => {
		const known = ids.get(id) ?? `:id${String(ids.size)}:`;
		ids.set(id, known);
		return known;
	});
}

/** A style attribute as the DOM writes it back. */
function cssText(page: ArtifactPage, style: string): string {
	const element = page.document.createElement("div");
	element.setAttribute("style", style);
	return element.style.cssText;
}
