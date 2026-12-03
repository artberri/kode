import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../domain/qr-content";
import { defaultDesign } from "../../domain/qr-design";
import { FixedMatrixEncoder } from "../../infrastructure/__testing__/fixed-matrix-encoder";
import { designQrCode } from "../design-qr-code";

function location(overrides: Partial<ContentOf<"location">>): ContentOf<"location"> {
	return {
		type: "location",
		mode: "address",
		address: "Kultur Etxea, Azpeitia",
		latitude: "",
		longitude: "",
		map: "google-maps",
		...overrides,
	};
}

const COORDINATES = { mode: "coordinates", latitude: "43,1849", longitude: "-2,2567" } as const;

describe("designQrCode's Kokapena", () => {
	it.each([
		{
			content: location({}),
			payload: "https://www.google.com/maps/search/?api=1&query=Kultur%20Etxea%2C%20Azpeitia",
		},
		{
			content: location({ map: "openstreetmap" }),
			payload: "https://www.openstreetmap.org/search?query=Kultur%20Etxea%2C%20Azpeitia",
		},
		{
			content: location(COORDINATES),
			payload: "https://www.google.com/maps/search/?api=1&query=43.1849%2C-2.2567",
		},
		{
			content: location({ ...COORDINATES, map: "openstreetmap" }),
			payload:
				"https://www.openstreetmap.org/?mlat=43.1849&mlon=-2.2567#map=17/43.1849/-2.2567",
		},
	])("encodes a place as a map link: $payload", ({ content, payload }) => {
		const encoder = new FixedMatrixEncoder();
		const result = designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder });
		expect(result).toMatchObject({ status: "ready", encoded: { type: "location", payload } });
		expect(encoder.encoded).toEqual([payload]);
	});

	it.each([
		{ latitude: "90,5", longitude: "-2,2567", field: "latitude" },
		{ latitude: "43,1849", longitude: "-180.1", field: "longitude" },
	])("refuses a $field out of range, without encoding anything", ({ field, ...typed }) => {
		const encoder = new FixedMatrixEncoder();
		const content = location({ mode: "coordinates", ...typed });
		expect(designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder })).toEqual({
			status: "invalid",
			problems: [{ field, reason: "range" }],
		});
		expect(encoder.encoded).toEqual([]);
	});

	it("waits for an address", () => {
		const encoder = new FixedMatrixEncoder();
		expect(
			designQrCode(
				{ content: location({ address: " " }), design: defaultDesign("Eskaneatu") },
				{ encoder },
			),
		).toEqual({ status: "empty" });
	});
});
