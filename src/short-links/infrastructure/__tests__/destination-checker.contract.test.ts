import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
	DESTINATION_BACKENDS,
	type OpenDestinationBackend,
} from "../__testing__/destination-checker-backends";

describe.each(DESTINATION_BACKENDS)("DestinationChecker, $name", (backend) => {
	let store: OpenDestinationBackend;

	beforeAll(async () => {
		store = await backend.open();
	});

	afterAll(async () => {
		await store.dispose();
	});

	it("answers the listed destinations, as given, and only those", async () => {
		const checker = await store.listing({ domains: ["evil.example"] });

		const unsafe = await checker.unsafe([
			"https://evil.example/a",
			"https://example.com/",
			"https://login.evil.example/?x=1",
		]);

		expect([...unsafe].toSorted()).toStrictEqual([
			"https://evil.example/a",
			"https://login.evil.example/?x=1",
		]);
	});

	it("lists a URL's host only for the pages whose path starts with its own", async () => {
		const checker = await store.listing({ urls: [["host.example", "/wp/login"]] });

		const unsafe = await checker.unsafe([
			"https://host.example/wp/login/step",
			"https://host.example/",
			"https://sub.host.example/wp/login",
		]);

		expect([...unsafe]).toStrictEqual(["https://host.example/wp/login/step"]);
	});

	it("never lists a shared host as a whole, only a URL or a subdomain under it", async () => {
		const checker = await store.listing({
			domains: ["github.io", "evil.github.io"],
			urls: [["ane.github.io", "/login"]],
		});

		const unsafe = await checker.unsafe([
			"https://other.github.io/blog",
			"https://evil.github.io/",
			"https://ane.github.io/login",
			"https://ane.github.io/blog",
		]);

		expect([...unsafe].toSorted()).toStrictEqual([
			"https://ane.github.io/login",
			"https://evil.github.io/",
		]);
	});

	it("answers nothing for no destinations, and for an empty list", async () => {
		const checker = await store.listing({});

		expect(await checker.unsafe([])).toStrictEqual(new Set());
		expect(await checker.unsafe(["https://evil.example/"])).toStrictEqual(new Set());
	});
});
