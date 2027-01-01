// oxlint-disable import/max-dependencies -- it wires the worker with each fake it needs
import { createHash } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";
import { ResolveRedirect } from "@/short-links/application/resolve-redirect";
import { shortLinkCode } from "@/short-links/infrastructure/__testing__/fixtures";
import { InMemoryRedirectDirectory } from "@/short-links/infrastructure/__testing__/in-memory-redirect-directory";
import { RecordHit } from "@/stats/application/record-hit";
import { InMemoryDailySaltStore } from "@/stats/infrastructure/__testing__/in-memory-daily-salt-store";
import { InMemoryHitRecorder } from "@/stats/infrastructure/__testing__/in-memory-hit-recorder";

import { respond } from "../redirect";

// The redirect Worker on kode.eus/k/* and /q/* (docs/decisions/0006-redirect-worker.md), answering
// from an in-memory directory in place of KV.

const DESTINATION = "https://example.com/azoka?x=1&utm_source=newsletter";

/** What `respond` recorded, and the work it left to finish after answering. */
interface Recording {
	readonly recorder: InMemoryHitRecorder;
	readonly pending: Promise<unknown>[];
}

async function visit(
	url: string,
	method = "GET",
	headers: Record<string, string> = {},
	recorder = new InMemoryHitRecorder(),
): Promise<{ response: Response } & Recording> {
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
	const pending: Promise<unknown>[] = [];
	const response = await respond(
		new Request(url, { method, headers }),
		new ResolveRedirect(directory),
		{
			recordHit: new RecordHit(
				recorder,
				new InMemoryDailySaltStore(),
				new FixedClock(new Date("2027-01-01T10:00:00Z")),
				new InMemoryLogger(),
			),
			waitUntil: (promise) => {
				pending.push(promise);
			},
		},
	);
	await Promise.all(pending);
	return { response, recorder, pending };
}

/** The Worker's answer to `method` on `url`, with an active `abc234` and a paused `gure-denda`. */
async function answer(url: string, method = "GET"): Promise<Response> {
	return (await visit(url, method)).response;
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

	describe("recording hits", () => {
		it.each([
			["https://kode.eus/k/abc234", "click"],
			["https://kode.eus/K/ABC234", "click"],
			["https://kode.eus/q/abc234", "qr"],
			["https://kode.eus/Q/ABC234/", "qr"],
		])("records one %s hit for %s", async (url, kind) => {
			const { recorder } = await visit(url, "GET", {
				"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) Firefox/125.0",
			});

			expect(recorder.hits).toHaveLength(1);
			expect(recorder.hits[0]).toMatchObject({
				kind,
				shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
			});
		});

		it("reads the campaign from the visited address, not from the link", async () => {
			const { recorder } = await visit("https://kode.eus/k/abc234?utm_source=Poster");

			expect(recorder.hits[0]?.campaign.source).toBe("poster");
		});

		it.each([
			["a HEAD", "https://kode.eus/k/abc234", "HEAD", {}],
			["a POST", "https://kode.eus/k/abc234", "POST", {}],
			["a prefetch", "https://kode.eus/k/abc234", "GET", { "Sec-Purpose": "prefetch" }],
			["a legacy prefetch", "https://kode.eus/k/abc234", "GET", { Purpose: "prefetch" }],
			["a paused link", "https://kode.eus/k/gure-denda", "GET", {}],
			["a blocked link", "https://kode.eus/k/blocked-1", "GET", {}],
			["an unknown link", "https://kode.eus/k/zzz999", "GET", {}],
		])("records nothing for %s", async (_, url, method, headers) => {
			const { recorder } = await visit(url, method, headers);

			expect(recorder.hits).toStrictEqual([]);
		});

		it("answers a prefetch as it does any visit", async () => {
			const plain = await answer("https://kode.eus/k/abc234");
			const { response } = await visit("https://kode.eus/k/abc234", "GET", {
				"Sec-Purpose": "prefetch",
			});

			expect(response.status).toBe(plain.status);
			expect(response.headers.get("Location")).toBe(plain.headers.get("Location"));
		});

		it("answers the same when recording fails", async () => {
			const recorder = new InMemoryHitRecorder();
			recorder.failWith = new Error("dataset unavailable");
			const plain = await answer("https://kode.eus/k/abc234");

			const { response } = await visit("https://kode.eus/k/abc234", "GET", {}, recorder);

			expect(response.status).toBe(plain.status);
			expect([...response.headers]).toStrictEqual([...plain.headers]);
		});

		it("answers without waiting for the recording to finish", async () => {
			const directory = new InMemoryRedirectDirectory();
			await directory.put(shortLinkCode("abc234"), {
				destination: DESTINATION,
				status: "active",
				shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
			});
			const waitUntil = vi.fn<(promise: Promise<unknown>) => void>();
			const recordHit = new RecordHit(
				new InMemoryHitRecorder(),
				new InMemoryDailySaltStore(),
				new FixedClock(new Date("2027-01-01T10:00:00Z")),
				new InMemoryLogger(),
			);

			const response = await respond(
				new Request("https://kode.eus/k/abc234"),
				new ResolveRedirect(directory),
				{ recordHit, waitUntil },
			);

			expect(response.status).toBe(302);
		});
	});
});
