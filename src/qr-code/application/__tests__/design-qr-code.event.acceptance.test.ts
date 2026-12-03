import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../domain/qr-content";
import { defaultDesign } from "../../domain/qr-design";
import { FixedMatrixEncoder } from "../../infrastructure/__testing__/fixed-matrix-encoder";
import { designQrCode } from "../design-qr-code";

function event(overrides: Partial<ContentOf<"event">>): ContentOf<"event"> {
	return {
		type: "event",
		title: "Bertso saioa",
		start: "2026-12-12T19:00",
		end: "",
		allDay: false,
		place: "",
		description: "",
		url: "",
		...overrides,
	};
}

function vevent(...lines: string[]): string {
	return ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");
}

describe("designQrCode's Ekitaldia", () => {
	it.each([
		{
			name: "a timed event, as floating local times",
			content: event({ end: "2026-12-12T21:00", place: "Kultur Etxea, Azpeitia" }),
			payload: vevent(
				"SUMMARY:Bertso saioa",
				"DTSTART:20261212T190000",
				"DTEND:20261212T210000",
				"LOCATION:Kultur Etxea, Azpeitia",
			),
		},
		{
			name: "a timed event on the night the clocks go back, as typed",
			content: event({ start: "2026-10-25T01:30", end: "2026-10-25T03:30" }),
			payload: vevent(
				"SUMMARY:Bertso saioa",
				"DTSTART:20261025T013000",
				"DTEND:20261025T033000",
			),
		},
		{
			name: "an all-day event over two days, with an exclusive end",
			content: event({ start: "2026-12-12T19:00", end: "2026-12-13T10:00", allDay: true }),
			payload: vevent(
				"SUMMARY:Bertso saioa",
				"DTSTART;VALUE=DATE:20261212",
				"DTEND;VALUE=DATE:20261214",
			),
		},
		{
			name: "every optional field",
			content: event({
				description: "Sarrera doan.\nEserlekuak mugatuak.",
				url: "kode.eus/sarrerak",
			}),
			payload: vevent(
				"SUMMARY:Bertso saioa",
				"DTSTART:20261212T190000",
				"DESCRIPTION:Sarrera doan. Eserlekuak mugatuak.",
				"URL:https://kode.eus/sarrerak",
			),
		},
	])("encodes $name", ({ content, payload }) => {
		const encoder = new FixedMatrixEncoder();
		const result = designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder });
		expect(result).toMatchObject({ status: "ready", encoded: { type: "event", payload } });
		expect(encoder.encoded).toEqual([payload]);
	});

	it.each([
		{ content: event({ end: "2026-12-12T18:59" }), field: "end", reason: "before-start" },
		{
			content: event({ end: "2026-12-11T23:00", allDay: true }),
			field: "end",
			reason: "before-start",
		},
		{ content: event({ url: "ftp://kode.eus" }), field: "url", reason: "scheme" },
	])("refuses $field as $reason, without encoding anything", ({ content, field, reason }) => {
		const encoder = new FixedMatrixEncoder();
		expect(designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder })).toEqual({
			status: "invalid",
			problems: [{ field, reason }],
		});
		expect(encoder.encoded).toEqual([]);
	});

	it.each([
		{ name: "a title", content: event({ title: " " }) },
		{ name: "a start", content: event({ start: "" }) },
	])("waits for $name", ({ content }) => {
		const encoder = new FixedMatrixEncoder();
		expect(designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder })).toEqual({
			status: "empty",
		});
	});
});
