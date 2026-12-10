import { describe, expect, it } from "vitest";

import { isAppHostRequest, isSameOriginRequest } from "../same-origin";

describe("isAppHostRequest", () => {
	it("accepts a post from the app host in production", () => {
		expect(
			isAppHostRequest({
				origin: "https://app.kode.eus",
				host: "app.kode.eus",
				appHost: "app.kode.eus",
			}),
		).toBe(true);
	});

	it("accepts a post from the app host under next dev, port included", () => {
		expect(
			isAppHostRequest({
				origin: "http://app.localhost:3000",
				host: "app.localhost:3000",
				appHost: "app.localhost",
			}),
		).toBe(true);
	});

	it("refuses a request with no Origin", () => {
		expect(
			isAppHostRequest({ origin: null, host: "app.kode.eus", appHost: "app.kode.eus" }),
		).toBe(false);
	});

	it.each([
		["another site", "https://evil.example"],
		["the site's own host", "https://kode.eus"],
		["a host that only ends like the app host", "https://notapp.kode.eus"],
		["the app host on another port", "https://app.kode.eus:8443"],
		["an opaque origin", "null"],
		["something that isn't a URL", "app.kode.eus"],
	])("refuses a post from %s", (_, origin) => {
		expect(isAppHostRequest({ origin, host: "app.kode.eus", appHost: "app.kode.eus" })).toBe(
			false,
		);
	});

	it("refuses a request to another host, even from its own origin", () => {
		expect(
			isAppHostRequest({
				origin: "https://kode.eus",
				host: "kode.eus",
				appHost: "app.kode.eus",
			}),
		).toBe(false);
	});

	it("refuses a request with no Host", () => {
		expect(
			isAppHostRequest({
				origin: "https://app.kode.eus",
				host: null,
				appHost: "app.kode.eus",
			}),
		).toBe(false);
	});
});

describe("isSameOriginRequest", () => {
	it.each([
		["https://kode.eus", "kode.eus"],
		["http://localhost:3000", "localhost:3000"],
	])("accepts a post from %s to %s", (origin, host) => {
		expect(isSameOriginRequest({ origin, host })).toBe(true);
	});

	it.each([
		["no Origin", null, "kode.eus"],
		["no Host", "https://kode.eus", null],
		["another site", "https://evil.example", "kode.eus"],
		["another port", "https://kode.eus:8443", "kode.eus"],
		["an opaque origin", "null", "kode.eus"],
	])("refuses a post with %s", (_, origin, host) => {
		expect(isSameOriginRequest({ origin, host })).toBe(false);
	});
});
