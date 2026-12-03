import { describe, expect, it } from "vitest";

import { parsePhoneNumber, splitInternational } from "../phone-number";

describe("parsePhoneNumber", () => {
	it("strips spaces, dashes, dots and brackets, and gives the number in international format", () => {
		expect(parsePhoneNumber("ES", " (600) 112-233.")).toEqual({
			status: "valid",
			country: "ES",
			callingCode: "34",
			national: "600112233",
			international: "+34600112233",
			formatted: "+34 600 112 233",
		});
	});

	it.each(["", "  "])("counts %j as empty", (number) => {
		expect(parsePhoneNumber("ES", number)).toEqual({ status: "empty" });
	});

	it.each([
		{ number: "+33 6 12 34 56 78", label: "a + prefix" },
		{ number: "0033 6 12 34 56 78", label: "a 00 prefix" },
	])("takes the country from $label", ({ number }) => {
		expect(parsePhoneNumber("ES", number)).toMatchObject({
			status: "valid",
			country: "FR",
			international: "+33612345678",
		});
	});

	it("drops a national trunk 0, as in 06 12 34 56 78 in France", () => {
		expect(parsePhoneNumber("FR", "06 12 34 56 78")).toMatchObject({
			international: "+33612345678",
		});
		expect(parsePhoneNumber("FR", "+33 (0)6 12 34 56 78")).toMatchObject({
			international: "+33612345678",
		});
	});

	it.each([
		{ country: "IT", number: "06 1234 5678", international: "+390612345678" },
		{ country: "VA", number: "06 698 12345", international: "+390669812345" },
		{ country: "SM", number: "0549 123456", international: "+3780549123456" },
		{ country: "CI", number: "07 07 12 34 56", international: "+2250707123456" },
	])("keeps $country's 0, which is part of the number", ({ country, number, international }) => {
		expect(parsePhoneNumber(country, number)).toMatchObject({ international });
	});

	it("keeps the selected country when a pasted code is one it shares", () => {
		expect(parsePhoneNumber("CA", "+1 416 555 0100")).toMatchObject({ country: "CA" });
		expect(parsePhoneNumber("ES", "+1 416 555 0100")).toMatchObject({ country: "US" });
	});

	it.each([
		{ number: "12345", reason: "too-short" },
		{ number: "12345678901234", reason: "too-long" },
		{ number: "600 ABC 233", reason: "characters" },
		{ number: "600+112233", reason: "characters" },
		{ number: "+999 600 112 233", reason: "calling-code" },
	])("refuses $number as $reason", ({ number, reason }) => {
		expect(parsePhoneNumber("ES", number)).toEqual({ status: "invalid", reason });
	});

	it("accepts 6 national digits, and 15 counting the calling code", () => {
		expect(parsePhoneNumber("ES", "123456")).toMatchObject({ status: "valid" });
		expect(parsePhoneNumber("ES", "1234567890123")).toMatchObject({
			international: "+341234567890123",
		});
		expect(parsePhoneNumber("US", "12345678901234")).toMatchObject({ status: "valid" });
	});
});

describe("splitInternational", () => {
	it("moves a pasted prefix into the country, leaving the national number", () => {
		expect(splitInternational("+33 6 12 34 56 78", "ES")).toEqual({
			country: "FR",
			number: "6 12 34 56 78",
		});
		expect(splitInternational("0033612345678", "ES")).toEqual({
			country: "FR",
			number: "612345678",
		});
	});

	it("leaves a national number, or an unknown prefix, alone", () => {
		expect(splitInternational("600 112 233", "ES")).toBeUndefined();
		expect(splitInternational("+999 1", "ES")).toBeUndefined();
	});
});
