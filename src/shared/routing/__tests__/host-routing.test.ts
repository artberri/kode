import { IncomingMessage } from "node:http";
import { Socket } from "node:net";

import { buildCustomRoute } from "next/dist/lib/build-custom-route";
import type { Redirect, Rewrite } from "next/dist/lib/load-custom-routes";
import { matchHas } from "next/dist/shared/lib/router/utils/prepare-destination";
import { describe, expect, it } from "vitest";

import { appHostFor, hostRouting, siteHomeFor } from "../host-routing";

const PUBLIC_ENTRIES = ["favicon.ico", "fonts", "icon.svg", "manifest.webmanifest"];

const routing = hostRouting({
	appHost: "app.kode.eus",
	appOrigin: "https://app.kode.eus",
	siteOrigin: "https://kode.eus",
	sitePages: ["/baldintzak", "/pribatutasuna", "/salatu"],
	publicEntries: PUBLIC_ENTRIES,
	siteContentSecurityPolicy: "site policy",
	dashboardContentSecurityPolicy: "dashboard policy",
	botCheckPages: ["/sortu-kontua", "/hasi-saioa"],
	botCheckContentSecurityPolicy: "bot check policy",
	siteBotCheckPages: ["/salatu"],
	siteBotCheckContentSecurityPolicy: "site bot check policy",
});

// Matches a rule as Next.js does: its source compiled to the routes manifest's regex (redirects
// never apply under /_next, as in Next.js's build), then its `has` and `missing` conditions against
// the request's Host header.
function applies(
	{ regex, has, missing }: { regex: string } & Pick<Rewrite, "has" | "missing">,
	host: string,
	pathname: string,
): boolean {
	const request = new IncomingMessage(new Socket());
	request.headers.host = host;
	return new RegExp(regex, "iu").test(pathname) && matchHas(request, {}, has, missing) !== false;
}

function rewriteOf(host: string, pathname: string): string | undefined {
	return routing.rewrites.beforeFiles
		.map((rule) => buildCustomRoute("rewrite", rule))
		.find((rule) => applies(rule, host, pathname))?.destination;
}

function redirectOf(host: string, pathname: string): Redirect | undefined {
	return routing.redirects.find((rule) =>
		applies(buildCustomRoute("redirect", rule, ["/_next"]), host, pathname),
	);
}

function headersOf(host: string, pathname: string): Record<string, string> {
	return Object.fromEntries(
		routing.headers
			.filter((rule) => applies(buildCustomRoute("header", rule), host, pathname))
			.flatMap((rule) => rule.headers)
			.map(({ key, value }) => [key, value]),
	);
}

describe("the app host", () => {
	it("is app.localhost under next dev and app.kode.eus in a build", () => {
		expect(appHostFor(true)).toBe("app.localhost");
		expect(appHostFor(false)).toBe("app.kode.eus");
	});
});

describe("siteHomeFor", () => {
	it("is the site's home page, on the dev server's port under next dev", () => {
		expect(siteHomeFor(false)).toBe("https://kode.eus/");
		expect(siteHomeFor(true, "3001")).toBe("http://localhost:3001/");
		expect(siteHomeFor(true)).toBe("http://localhost:3000/");
	});
});

describe("the dashboard rewrite", () => {
	it.each(["/", "/links", "/links/abc", "/dashboard", "/fontsx", "/favicon.icon"])(
		"serves %s on the app host from the dashboard segment",
		(pathname) => {
			expect(rewriteOf("app.kode.eus", pathname)).toBe("/dashboard/:path");
		},
	);

	it("matches the app host with a port, as under next dev", () => {
		expect(rewriteOf("app.kode.eus:3000", "/")).toBe("/dashboard/:path");
	});

	it.each([
		"/_next/static/chunks/main.js",
		"/__nextjs_original-stack-frames",
		"/favicon.ico",
		"/icon.svg",
		"/manifest.webmanifest",
		"/fonts/unbounded-800-latin.ttf",
	])("leaves %s on the app host to the build assets and public files", (pathname) => {
		expect(rewriteOf("app.kode.eus", pathname)).toBeUndefined();
	});

	it.each(["kode.eus", "localhost", "notapp.kode.eus", "appxkode.eus"])(
		"never rewrites on %s",
		(host) => {
			expect(rewriteOf(host, "/")).toBeUndefined();
		},
	);
});

describe("the dashboard redirect", () => {
	it.each(["/dashboard", "/dashboard/", "/dashboard/links/abc"])(
		"sends %s on the site host permanently to the app host",
		(pathname) => {
			expect(redirectOf("kode.eus", pathname)).toMatchObject({
				destination: "https://app.kode.eus/:path*",
				permanent: true,
			});
		},
	);

	it.each(["/dashboardx", "/dashboard-foo", "/", "/my-dashboard"])(
		"leaves %s on the site host alone",
		(pathname) => {
			expect(redirectOf("kode.eus", pathname)).toBeUndefined();
		},
	);

	it("never redirects on the app host", () => {
		expect(redirectOf("app.kode.eus", "/dashboard")).toBeUndefined();
	});
});

describe("the site pages' redirect", () => {
	it.each(["/baldintzak", "/pribatutasuna", "/salatu"])(
		"sends %s on the app host permanently to the site",
		(pathname) => {
			expect(redirectOf("app.kode.eus", pathname)).toMatchObject({
				destination: `https://kode.eus${pathname}`,
				permanent: true,
			});
		},
	);

	it.each(["/baldintzak", "/pribatutasuna", "/salatu"])(
		"leaves %s on the site host alone",
		(pathname) => {
			expect(redirectOf("kode.eus", pathname)).toBeUndefined();
		},
	);

	it.each(["/baldintzakx", "/baldintzak/x", "/ezarpenak"])(
		"leaves %s on the app host to the dashboard",
		(pathname) => {
			expect(redirectOf("app.kode.eus", pathname)).toBeUndefined();
		},
	);
});

describe("the headers", () => {
	it("give site pages the site's policy and none of the dashboard's", () => {
		const headers = headersOf("kode.eus", "/");
		expect(headers["Content-Security-Policy"]).toBe("site policy");
		expect(headers).toHaveProperty("Referrer-Policy", "strict-origin-when-cross-origin");
		expect(headers).not.toHaveProperty("Cache-Control");
		expect(headers).not.toHaveProperty("X-Robots-Tag");
	});

	it.each(["/", "/links", "/unknown/path"])(
		"give %s on the app host the dashboard's policy, no caching and noindex",
		(pathname) => {
			const headers = headersOf("app.kode.eus", pathname);
			expect(headers["Content-Security-Policy"]).toBe("dashboard policy");
			expect(headers).toHaveProperty("Cache-Control", "private, no-store");
			expect(headers).toHaveProperty("X-Robots-Tag", "noindex");
			expect(headers).toHaveProperty("Referrer-Policy", "strict-origin-when-cross-origin");
		},
	);

	it.each(["/sortu-kontua", "/hasi-saioa"])(
		"give %s on the app host the bot check's policy, and the rest of the dashboard's headers",
		(pathname) => {
			const headers = headersOf("app.kode.eus", pathname);
			expect(headers["Content-Security-Policy"]).toBe("bot check policy");
			expect(headers).toHaveProperty("Cache-Control", "private, no-store");
			expect(headers).toHaveProperty("X-Robots-Tag", "noindex");
			expect(headers).toHaveProperty("Referrer-Policy", "strict-origin-when-cross-origin");
		},
	);

	it.each(["/hasi-saioa/kodea", "/hasi-saioax", "/x/hasi-saioa"])(
		"keep the dashboard's policy on %s",
		(pathname) => {
			expect(headersOf("app.kode.eus", pathname)["Content-Security-Policy"]).toBe(
				"dashboard policy",
			);
		},
	);

	it("give the site's /salatu its bot check policy, and no dashboard headers", () => {
		const headers = headersOf("kode.eus", "/salatu");
		expect(headers["Content-Security-Policy"]).toBe("site bot check policy");
		expect(headers).toHaveProperty("Referrer-Policy", "strict-origin-when-cross-origin");
		expect(headers).not.toHaveProperty("Cache-Control");
		expect(headers).not.toHaveProperty("X-Robots-Tag");
	});

	it.each(["/salatu/x", "/salatux", "/x/salatu", "/"])(
		"keep the site's policy on the site host's %s",
		(pathname) => {
			expect(headersOf("kode.eus", pathname)["Content-Security-Policy"]).toBe("site policy");
		},
	);

	it("keep the dashboard's policy on the app host's /salatu, which redirects to the site", () => {
		expect(headersOf("app.kode.eus", "/salatu")["Content-Security-Policy"]).toBe(
			"dashboard policy",
		);
	});

	it("keep the site's policy on the site host's /hasi-saioa", () => {
		expect(headersOf("kode.eus", "/hasi-saioa")["Content-Security-Policy"]).toBe("site policy");
	});

	it.each(["/_next/static/chunks/main.js", "/favicon.ico", "/fonts/unbounded-800-latin.ttf"])(
		"leave %s on the app host to its normal caching",
		(pathname) => {
			expect(headersOf("app.kode.eus", pathname)).toEqual({});
		},
	);
});
