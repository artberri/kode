import { describe, expect, it } from "vitest";

import { parseEmailAddress } from "../email-address";

describe("parseEmailAddress", () => {
	it("trims and lowercases the address", () => {
		expect(parseEmailAddress("  Ane.Etxeberria@Kode.EUS \n")).toBe("ane.etxeberria@kode.eus");
	});

	it("takes a punycode domain, which is how an internationalised domain arrives", () => {
		expect(parseEmailAddress("ane@xn--bcher-kva.eus")).toBe("ane@xn--bcher-kva.eus");
	});

	it("takes the symbols an address may hold before its @", () => {
		expect(parseEmailAddress("ane+kode_1@kode.eus")).toBe("ane+kode_1@kode.eus");
	});

	it("takes dots between words and hyphens inside a domain label", () => {
		expect(parseEmailAddress("ane.m.etxe@kode-bat.eus")).toBe("ane.m.etxe@kode-bat.eus");
	});

	it.each([
		["nothing", ""],
		["only spaces", "   "],
		["no @", "ane.kode.eus"],
		["two @", "ane@kode@kode.eus"],
		["nothing before the @", "@kode.eus"],
		["no dot in the domain", "ane@kode"],
		["an empty domain label", "ane@kode..eus"],
		["a domain ending in a dot", "ane@kode.eus."],
		["a character outside ASCII", "iñaki@kode.eus"],
		["a domain outside ASCII", "ane@bücher.eus"],
		["a space inside", "ane etxeberria@kode.eus"],
		["a character that could break a header", "ane<x>@kode.eus"],
		["a leading dot", ".ane@kode.eus"],
		["a trailing dot before the @", "ane.@kode.eus"],
		["two dots in a row", "a..b@kode.eus"],
		["a domain label starting with a hyphen", "ane@-kode.eus"],
		["a domain label ending with a hyphen", "ane@kode-.eus"],
	])("refuses %s", (_case, input) => {
		expect(parseEmailAddress(input)).toBeUndefined();
	});

	it("takes 254 characters and refuses 255", () => {
		const domain = "@kode.eus";
		expect(parseEmailAddress("a".repeat(254 - domain.length) + domain)).toHaveLength(254);
		expect(parseEmailAddress("a".repeat(255 - domain.length) + domain)).toBeUndefined();
	});
});
