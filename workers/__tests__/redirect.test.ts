import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { ResolveRedirect } from "@/short-links/application/resolve-redirect";
import { shortLinkCode } from "@/short-links/infrastructure/__testing__/fixtures";
import { InMemoryRedirectDirectory } from "@/short-links/infrastructure/__testing__/in-memory-redirect-directory";

import { respond } from "../redirect";

// The redirect Worker on kode.eus/k/* and /q/* (docs/decisions/0006-redirect-worker.md), answering
// from an in-memory directory in place of KV.

const DESTINATION = "https://example.com/azoka?x=1&utm_source=newsletter";

/** The Worker's answer to `method` on `url`, with an active `abc234` and a paused `gure-denda`. */
async function answer(url: string, method = "GET"): Promise<Response> {
	const directory = new InMemoryRedirectDirectory();
	await directory.put(shortLinkCode("abc234"), {
		destination: DESTINATION,
		status: "active",
		shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
	});
	await directory.put(shortLinkCode("gure-denda"), {
		destination: "https://example.org/",
		status: "paused",
		shortLinkId: "0193a1b2-0000-7000-8000-000000000002",
	});
	await directory.put(shortLinkCode("blocked-1"), {
		destination: "https://evil.example/",
		status: "blocked",
		shortLinkId: "0193a1b2-0000-7000-8000-000000000003",
	});
	return await respond(new Request(url, { method }), new ResolveRedirect(directory));
}

/** The text of the page's one `<style>` element. */
function inlineStyle(page: string): string {
	const style = /<style>(.*)<\/style>/su.exec(page)?.[1];
	if (style === undefined) {
		throw new Error("The page has no style element");
	}
	return style;
}

describe("the redirect Worker", () => {
	it.each(["https://kode.eus/k/abc234", "https://kode.eus/Q/ABC234/"])(
		"redirects %s to the link's destination, uncached and unindexed",
		async (url) => {
			const response = await answer(url);

			expect(response.status).toBe(302);
			expect(response.headers.get("Location")).toBe(DESTINATION);
			expect(response.headers.get("Cache-Control")).toBe("no-store");
			expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
		},
	);

	it("ignores the short link's query string, and redirects to the destination as stored", async () => {
		const response = await answer("https://kode.eus/k/abc234?x=2&utm_source=other");

		expect(response.headers.get("Location")).toBe(DESTINATION);
	});

	it("redirects a HEAD as it does a GET", async () => {
		const response = await answer("https://kode.eus/k/abc234", "HEAD");

		expect(response.status).toBe(302);
		expect(response.headers.get("Location")).toBe(DESTINATION);
	});

	it("sends a paused link to the paused-link page, which names its code", async () => {
		const response = await answer("https://kode.eus/q/GURE-DENDA");

		expect(response.status).toBe(302);
		expect(response.headers.get("Location")).toBe(
			"https://kode.eus/esteka-etenda?k=gure-denda",
		);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
	});

	it.each(["https://kode.eus/k/zzz999", "https://kode.eus/k/", "https://kode.eus/k/abc234/more"])(
		"answers 404 to %s with a small Basque page that loads nothing",
		async (url) => {
			const response = await answer(url);
			const page = await response.text();

			expect(response.status).toBe(404);
			expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
			expect(response.headers.get("Cache-Control")).toBe("no-store");
			expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
			expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
			expect(page).toContain('<html lang="eu">');
			expect(page).toContain('href="https://kode.eus/"');
			expect(page).not.toMatch(/<(?:script|img|link|iframe)\b|src=|url\(/u);
		},
	);

	it("allows the 404 page's own style by its hash, and nothing else", async () => {
		const response = await answer("https://kode.eus/k/zzz999");
		const hash = createHash("sha256")
			.update(inlineStyle(await response.text()))
			.digest("base64");

		expect(response.headers.get("Content-Security-Policy")).toBe(
			`default-src 'none'; style-src 'sha256-${hash}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
		);
	});

	it("answers 404 to a HEAD with no body", async () => {
		const response = await answer("https://kode.eus/k/zzz999", "HEAD");

		expect(response.status).toBe(404);
		expect(response.body).toBeNull();
	});

	it.each(["POST", "PUT", "DELETE"])(
		"answers 405 to a %s, naming the methods it allows",
		async (method) => {
			const response = await answer("https://kode.eus/k/abc234", method);

			expect(response.status).toBe(405);
			expect(response.headers.get("Allow")).toBe("GET, HEAD");
		},
	);

	it.each([
		"https://kode.eus/k/abc234",
		"https://kode.eus/k/gure-denda",
		"https://kode.eus/k/zzz999",
	])("sets no cookie on %s", async (url) => {
		const response = await answer(url);

		expect(response.headers.get("Set-Cookie")).toBeNull();
	});

	it("sends a blocked link to its page on the site, with the code, uncached and unindexed", async () => {
		const response = await answer("https://kode.eus/K/BLOCKED-1");

		expect(response.status).toBe(302);
		expect(response.headers.get("Location")).toBe(
			"https://kode.eus/esteka-blokeatuta?k=blocked-1",
		);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
		expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
	});
});
