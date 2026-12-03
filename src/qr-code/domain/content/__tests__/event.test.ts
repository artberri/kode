import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../qr-content";
import { encodeEvent, moveStart } from "../event";

const EVENT: ContentOf<"event"> = {
	type: "event",
	title: "Bertso saioa",
	start: "2026-12-12T19:00",
	end: "",
	allDay: false,
	place: "",
	description: "",
	url: "",
};

function event(overrides: Partial<ContentOf<"event">>) {
	return encodeEvent({ ...EVENT, ...overrides });
}

function vevent(...lines: string[]): string {
	return ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");
}

describe("encodeEvent", () => {
	it("holds a bare VEVENT with floating local times, lines ending in CRLF", () => {
		expect(event({ end: "2026-12-12T21:00" })).toEqual({
			status: "valid",
			encoded: {
				type: "event",
				payload: vevent(
					"SUMMARY:Bertso saioa",
					"DTSTART:20261212T190000",
					"DTEND:20261212T210000",
				),
				title: "Bertso saioa",
			},
		});
	});

	it("leaves DTEND out when there is no end", () => {
		expect(event({})).toMatchObject({
			encoded: { payload: vevent("SUMMARY:Bertso saioa", "DTSTART:20261212T190000") },
		});
	});

	it.each([
		["2026-12-12T19:00", "", "20261213"],
		["2026-12-12T19:00", "2026-12-12T08:00", "20261213"],
		["2026-12-31T00:00", "", "20270101"],
		["2026-02-27T00:00", "2026-02-28T00:00", "20260301"],
		["2028-02-28T00:00", "", "20280229"],
	])(
		"writes an all-day event from %s to %j as dates, ending the day after: %s",
		(start, end, exclusiveEnd) => {
			expect(event({ start, end, allDay: true })).toMatchObject({
				encoded: {
					payload: vevent(
						"SUMMARY:Bertso saioa",
						`DTSTART;VALUE=DATE:${start.slice(0, 10).replaceAll("-", "")}`,
						`DTEND;VALUE=DATE:${exclusiveEnd}`,
					),
				},
			});
		},
	);

	it("writes the place, description and url trimmed and unescaped, line breaks as spaces", () => {
		expect(
			event({
				title: " Bertso saioa; Azpeitia ",
				place: "Kultur Etxea, Azpeitia",
				description: String.raw`Lehena\bigarrena` + " \r\n Hirugarrena\n\nLaugarrena",
				url: "https://kode.eus/sarrerak",
			}),
		).toMatchObject({
			encoded: {
				payload: vevent(
					"SUMMARY:Bertso saioa; Azpeitia",
					"DTSTART:20261212T190000",
					"LOCATION:Kultur Etxea, Azpeitia",
					String.raw`DESCRIPTION:Lehena\bigarrena Hirugarrena Laugarrena`,
					"URL:https://kode.eus/sarrerak",
				),
				title: "Bertso saioa; Azpeitia",
			},
		});
	});

	it("takes an end equal to the start", () => {
		expect(event({ end: "2026-12-12T19:00" })).toMatchObject({ status: "valid" });
	});

	it("refuses an end before the start, and a wrong url, together", () => {
		expect(event({ end: "2026-12-12T18:00", url: "a b" })).toEqual({
			status: "invalid",
			problems: [
				{ field: "end", reason: "before-start" },
				{ field: "url", reason: "spaces" },
			],
		});
	});

	it("compares an all-day event's days only", () => {
		expect(event({ end: "2026-12-12T08:00", allDay: true })).toMatchObject({ status: "valid" });
		expect(event({ end: "2026-12-11T23:00", allDay: true })).toEqual({
			status: "invalid",
			problems: [{ field: "end", reason: "before-start" }],
		});
	});

	it.each([
		["a title", { title: "  " }],
		["a start", { start: "" }],
		["a whole start", { start: "2026-12-12" }],
	])("waits for %s", (_name, overrides) => {
		expect(event(overrides)).toEqual({ status: "empty" });
	});
});

describe("moveStart", () => {
	it("keeps the end while the start stays before it", () => {
		expect(
			moveStart({ start: "2026-12-12T19:00", end: "2026-12-12T21:00" }, "2026-12-12T20:00"),
		).toEqual({
			start: "2026-12-12T20:00",
			end: "2026-12-12T21:00",
		});
	});

	it("moves the end with a start that passes it, keeping the length", () => {
		expect(
			moveStart({ start: "2026-12-12T19:00", end: "2026-12-12T21:00" }, "2026-12-12T22:30"),
		).toEqual({
			start: "2026-12-12T22:30",
			end: "2026-12-13T00:30",
		});
	});

	it("moves the end across a month's end", () => {
		expect(
			moveStart({ start: "2026-12-30T10:00", end: "2026-12-31T10:00" }, "2027-01-15T10:00"),
		).toEqual({
			start: "2027-01-15T10:00",
			end: "2027-01-16T10:00",
		});
	});

	it("keeps an all-day end while the start's day stays on or before the end's day", () => {
		expect(
			moveStart(
				{ start: "2026-12-12T19:00", end: "2026-12-13T10:00", allDay: true },
				"2026-12-13T19:00",
			),
		).toEqual({ start: "2026-12-13T19:00", end: "2026-12-13T10:00" });
	});

	it("moves an all-day end with a start whose day passes it, keeping the length", () => {
		expect(
			moveStart(
				{ start: "2026-12-12T19:00", end: "2026-12-13T10:00", allDay: true },
				"2026-12-15T19:00",
			),
		).toEqual({ start: "2026-12-15T19:00", end: "2026-12-16T10:00" });
	});

	it("leaves an empty end empty", () => {
		expect(moveStart({ start: "2026-12-12T19:00", end: "" }, "2026-12-20T19:00")).toEqual({
			start: "2026-12-20T19:00",
			end: "",
		});
	});

	it("puts the end on the new start when there was no start to measure from", () => {
		expect(moveStart({ start: "", end: "2026-12-12T21:00" }, "2026-12-13T19:00")).toEqual({
			start: "2026-12-13T19:00",
			end: "2026-12-13T19:00",
		});
	});
});
