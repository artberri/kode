import { describe, expect, it } from "vitest";

import { parseDestination } from "../destination";

describe("parseDestination", () => {
	it.each([
		["https://example.com/path?q=1#top", "https://example.com/path?q=1#top"],
		["http://example.com/", "http://example.com/"],
		["  https://example.com/a  ", "https://example.com/a"],
		["example.com", "https://example.com/"],
		["example.com:8080/a", "https://example.com:8080/a"],
		["www.example.com/a?b=c", "https://www.example.com/a?b=c"],
		["HTTPS://EXAMPLE.COM/Path", "https://example.com/Path"],
		["https://bürger.example/", "https://xn--brger-kva.example/"],
		["https://example.com/k/abcd", "https://example.com/k/abcd"],
		["https://kode.eus/salatu", "https://kode.eus/salatu"],
		["https://app.kode.eus/k/abcd", "https://app.kode.eus/k/abcd"],
		["https://kode.eus/kode", "https://kode.eus/kode"],
	])("accepts %s as %s", (input, destination) => {
		expect(parseDestination(input)).toStrictEqual({ status: "valid", destination });
	});

	it.each([
		["ftp://example.com/file"],
		["javascript:alert(1)"],
		["mailto:ane@kode.eus"],
		["data:text/html,hi"],
	])("refuses %s as an unsupported scheme", (input) => {
		expect(parseDestination(input)).toStrictEqual({
			status: "invalid",
			reason: "unsupported-scheme",
		});
	});

	it.each([
		[""],
		["   "],
		["localhost"],
		["localhost:3000"],
		["https://localhost/"],
		["https://exa mple.com/"],
		["https://"],
		["https://bank.example@evil.example/"],
		["https://ane:secret@example.com/"],
		["https://:secret@example.com/"],
	])("refuses %j as an invalid destination", (input) => {
		expect(parseDestination(input)).toStrictEqual({
			status: "invalid",
			reason: "invalid-destination",
		});
	});

	it.each([
		["https://kode.eus/k/abcd"],
		["http://kode.eus/q/abcd"],
		["https://www.kode.eus/k/abcd"],
		["HTTPS://KODE.EUS/Q/ABCD"],
		["kode.eus/k/abcd"],
		["https://kode.eus/K/abcd?x=1"],
		["https://kode.eus/k"],
		["https://kode.eus/%6b/abcd"],
		["https://kode.eus./k/abcd"],
	])("refuses %s, a KODE short link, as a loop", (input) => {
		expect(parseDestination(input)).toStrictEqual({ status: "invalid", reason: "loop" });
	});

	it("accepts a destination of 2,048 characters and refuses one longer", () => {
		const base = "https://example.com/";
		const longest = base + "a".repeat(2048 - base.length);

		expect(parseDestination(longest)).toStrictEqual({ status: "valid", destination: longest });
		expect(parseDestination(`${longest}a`)).toStrictEqual({
			status: "invalid",
			reason: "too-long",
		});
	});

	it("measures the destination as stored, so a typed address that grows past the limit is too long", () => {
		const typed = `example.com/${"a".repeat(2048 - "example.com/".length)}`;

		expect(parseDestination(typed)).toStrictEqual({ status: "invalid", reason: "too-long" });
	});

	it.each([
		["https://127.0.0.1/"],
		["http://192.168.1.10:8080/login"],
		["8.8.8.8"],
		["http://2130706433/"],
		["http://0x7f.1/"],
		["https://[::1]/"],
		["https://[2001:db8::1]/a"],
	])("refuses %s, an IP address", (input) => {
		expect(parseDestination(input)).toStrictEqual({ status: "invalid", reason: "ip-address" });
	});

	it.each([
		["https://bit.ly/3abcd"],
		["tinyurl.com/yx"],
		["https://www.t.co/abc"],
		["https://BIT.LY./x"],
		["https://is.gd/x"],
	])("refuses %s, on another shortener", (input) => {
		expect(parseDestination(input)).toStrictEqual({
			status: "invalid",
			reason: "other-shortener",
		});
	});

	it("doesn't take a host that only ends like a shortener for one", () => {
		expect(parseDestination("https://orbit.ly/")).toMatchObject({ status: "valid" });
		expect(parseDestination("https://example.com/bit.ly")).toMatchObject({ status: "valid" });
	});
});
