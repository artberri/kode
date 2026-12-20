/**
 * Payload shapes that follow their format but fail on real phone scanners. Each failure names
 * docs/SCANNER_COMPATIBILITY.md, where the scanner tests behind it are written down.
 */
import { describe, expect, it } from "vitest";

import { encodeContent } from "../encode-content";
import { linkQrPayload } from "../link-qr-payload";
import type { QrContent } from "../qr-content";

const DOC = "see docs/SCANNER_COMPATIBILITY.md";

function payloadOf(content: QrContent): string {
	const result = encodeContent(content);
	if (result.status !== "valid") {
		throw new Error(`Expected a valid code, got ${result.status}`);
	}
	return result.encoded.payload;
}

describe("payloads real scanners read", () => {
	const event = payloadOf({
		type: "event",
		title: "Bertso saioa, Azpeitian",
		start: "2026-12-12T19:00",
		end: "2026-12-12T21:00",
		allDay: false,
		place: "Kultur Etxea; Azpeitia",
		description: "Sarrera doan,\nlehen ilaran",
		url: "",
	});

	it("keeps an event a bare VEVENT, which the Mi scanner needs", () => {
		expect(event, `Write a bare VEVENT, not inside VCALENDAR: ${DOC}`).toMatch(
			/^BEGIN:VEVENT\r\n/u,
		);
		expect(event, `A TZID makes the Mi scanner show plain text: ${DOC}`).not.toContain("TZID");
	});

	it("writes an event's times as floating local times, with no Z", () => {
		expect(
			event,
			`Scanners read a UTC time as local clock time; write it floating: ${DOC}`,
		).not.toMatch(/^DT(?:START|END)[^:]*:\d{8}T\d{6}Z/mu);
	});

	it("leaves an event's text unescaped, as scanners show escapes as typed", () => {
		expect(
			event,
			`Scanners show \\, and \\n literally; write the text as typed: ${DOC}`,
		).not.toMatch(/\\[,;nN\\]/u);
	});

	it("writes a tiny coordinate as typed, never in exponent form", () => {
		const location = payloadOf({
			type: "location",
			mode: "coordinates",
			address: "",
			latitude: "0.0000005",
			longitude: "-2.2567",
			map: "google-maps",
		});
		expect(
			location,
			`Google Maps reads 5e-7 as a word; keep the typed digits: ${DOC}`,
		).not.toMatch(/\de[+-]?\d/iu);
	});

	it("keeps a short link's address in alphanumeric characters, with no query string", () => {
		const address = linkQrPayload("abc-234");
		expect(
			address,
			`A lowercase letter or a query string leaves alphanumeric mode and densifies the code: ${DOC}`,
		).toMatch(/^[0-9A-Z $%*+\-./:]+$/u);
		expect(address).not.toContain("?");
	});
});
