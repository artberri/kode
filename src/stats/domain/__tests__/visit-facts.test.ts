import { describe, expect, it } from "vitest";

import { campaignOf, languageOf, referrerHostOf, regionOf } from "../visit-facts";

describe("languageOf", () => {
	it.each([
		["eu-ES,eu;q=0.9,es;q=0.8", "eu"],
		["ES", "es"],
		["fr-CH, fr;q=0.9", "fr"],
		["en;q=0.5", "en"],
		["*", ""],
		["", ""],
		["123", ""],
		["garbage!!", ""],
		[null, ""],
	])("reads %j as %j", (header, language) => {
		expect(languageOf(header)).toBe(language);
	});
});

describe("referrerHostOf", () => {
	it.each([
		["https://l.instagram.com/?u=https%3A%2F%2Fprivate", "l.instagram.com"],
		["https://WWW.Example.COM/a/b?c=d#e", "example.com"],
		["http://example.com:8080/", "example.com"],
		["android-app://com.google.android.gm/", ""],
		["nonsense", ""],
		["", ""],
		[null, ""],
	])("reads %j as %j", (referer, host) => {
		expect(referrerHostOf(referer)).toBe(host);
	});
});

describe("campaignOf", () => {
	it("reads the utm parameters of the address, lowercased", () => {
		expect(
			campaignOf("https://kode.eus/k/a?utm_source=A&utm_medium=B&utm_campaign=C&x=1"),
		).toStrictEqual({
			source: "a",
			medium: "b",
			campaign: "c",
		});
	});

	it("is empty for an address without them or one that isn't an address", () => {
		const none = { source: "", medium: "", campaign: "" };

		expect(campaignOf("https://kode.eus/k/a")).toStrictEqual(none);
		expect(campaignOf("nonsense")).toStrictEqual(none);
	});
});

describe("regionOf", () => {
	it("joins the country and the region", () => {
		expect(regionOf("ES", "PV")).toBe("ES-PV");
	});

	it("is empty when either is missing", () => {
		expect(regionOf("ES")).toBe("");
		expect(regionOf(undefined, "PV")).toBe("");
	});
});
