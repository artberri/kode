import { describe, expect, it } from "vitest";

import type { BlocklistEntry } from "../blocklist";
import { hostsToLookUp, isListed } from "../blocklist-matching";

const domain = (host: string): BlocklistEntry => ({ kind: "domain", host, value: host });
const url = (host: string, path: string): BlocklistEntry => ({
	kind: "url",
	host,
	value: `${host}${path}`,
});

describe("hostsToLookUp", () => {
	it("lists the host and the domains it belongs to, down to two labels", () => {
		expect(hostsToLookUp("a.b.evil.example")).toStrictEqual([
			"a.b.evil.example",
			"b.evil.example",
			"evil.example",
		]);
		expect(hostsToLookUp("evil.example")).toStrictEqual(["evil.example"]);
	});
});

describe("isListed", () => {
	it("lists a domain and every host under it", () => {
		const entries = [domain("evil.example")];

		expect(isListed("https://evil.example/a", entries)).toBe(true);
		expect(isListed("https://login.evil.example/", entries)).toBe(true);
		expect(isListed("https://notevil.example/", entries)).toBe(false);
		expect(isListed("https://example/", entries)).toBe(false);
	});

	it("lists a URL's host only for the pages whose path starts with its own", () => {
		const entries = [url("host.example", "/wp/login")];

		expect(isListed("https://host.example/wp/login", entries)).toBe(true);
		expect(isListed("https://host.example/wp/login/", entries)).toBe(true);
		expect(isListed("https://host.example/wp/login/step2?x=1", entries)).toBe(true);
		expect(isListed("https://host.example/wp", entries)).toBe(false);
		expect(isListed("https://host.example/", entries)).toBe(false);
		expect(isListed("https://other.example/wp/login", entries)).toBe(false);
		expect(isListed("https://sub.host.example/wp/login", entries)).toBe(false);
	});

	it("never lists a shared host as a whole", () => {
		const entries = [domain("github.io"), domain("pages.dev"), domain("docs.google.com")];

		expect(isListed("https://ane.github.io/blog", entries)).toBe(false);
		expect(isListed("https://kode.pages.dev/", entries)).toBe(false);
		expect(isListed("https://docs.google.com/forms/d/1", entries)).toBe(false);
	});

	it("lists a subdomain of a shared host, and a URL on it", () => {
		expect(isListed("https://evil.github.io/a", [domain("evil.github.io")])).toBe(true);
		expect(isListed("https://x.evil.github.io/a", [domain("evil.github.io")])).toBe(true);
		expect(isListed("https://ane.github.io/login", [url("ane.github.io", "/login")])).toBe(
			true,
		);
		expect(isListed("https://ane.github.io/blog", [url("ane.github.io", "/login")])).toBe(
			false,
		);
		expect(
			isListed("https://docs.google.com/forms/x", [url("docs.google.com", "/forms/x")]),
		).toBe(true);
	});

	it("lists nothing when there are no entries", () => {
		expect(isListed("https://evil.example/", [])).toBe(false);
	});
});
