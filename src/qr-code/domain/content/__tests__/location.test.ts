import { describe, expect, it } from "vitest";

import type { ContentOf } from "../../qr-content";
import { encodeLocation } from "../location";

function location(overrides: Partial<ContentOf<"location">>) {
	return encodeLocation({
		type: "location",
		mode: "address",
		address: "Kultur Etxea, Azpeitia",
		latitude: "",
		longitude: "",
		map: "google-maps",
		...overrides,
	});
}

function coordinates(latitude: string, longitude: string, map: ContentOf<"location">["map"]) {
	return location({ mode: "coordinates", address: "", latitude, longitude, map });
}

describe("encodeLocation", () => {
	it("searches an address in Google Maps, percent-encoded", () => {
		expect(location({ address: " Goñi kalea 3 & 5, Azpeitia " })).toEqual({
			status: "valid",
			encoded: {
				type: "location",
				payload:
					"https://www.google.com/maps/search/?api=1&query=Go%C3%B1i%20kalea%203%20%26%205%2C%20Azpeitia",
				mode: "address",
				label: "Goñi kalea 3 & 5, Azpeitia",
			},
		});
	});

	it("searches an address in OpenStreetMap", () => {
		expect(location({ map: "openstreetmap" })).toMatchObject({
			encoded: {
				payload: "https://www.openstreetmap.org/search?query=Kultur%20Etxea%2C%20Azpeitia",
			},
		});
	});

	it("searches coordinates in Google Maps as lat,lng", () => {
		expect(coordinates("43.1849", "-2.2567", "google-maps")).toEqual({
			status: "valid",
			encoded: {
				type: "location",
				payload: "https://www.google.com/maps/search/?api=1&query=43.1849%2C-2.2567",
				mode: "coordinates",
				label: "43.1849, -2.2567",
			},
		});
	});

	it("drops a pin on coordinates in OpenStreetMap", () => {
		expect(coordinates("43.1849", "-2.2567", "openstreetmap")).toMatchObject({
			encoded: {
				payload:
					"https://www.openstreetmap.org/?mlat=43.1849&mlon=-2.2567#map=17/43.1849/-2.2567",
			},
		});
	});

	it.each([
		["43,1849", "-2,2567", "43.1849", "-2.2567"],
		[" +43.5 ", "2.", "43.5", "2"],
		["-90", "180", "-90", "180"],
		["90,0", "-180", "90.0", "-180"],
		[",5", "-.25", "0.5", "-0.25"],
		["0,0000005", "-0.00000025", "0.0000005", "-0.00000025"],
		["43.10", "+.5", "43.10", "0.5"],
	])("reads %j and %j as %s,%s", (latitude, longitude, lat, lng) => {
		expect(coordinates(latitude, longitude, "google-maps")).toMatchObject({
			encoded: { label: `${lat}, ${lng}` },
		});
	});

	it("ignores the coordinates while on an address, and the address while on coordinates", () => {
		expect(location({ latitude: "x", longitude: "y" })).toMatchObject({ status: "valid" });
		expect(
			location({ mode: "coordinates", address: "Azpeitia", latitude: "1", longitude: "2" }),
		).toMatchObject({ encoded: { label: "1, 2" } });
	});

	it("waits for an address", () => {
		expect(location({ address: "  " })).toEqual({ status: "empty" });
	});

	it("waits for both coordinates", () => {
		expect(coordinates("", "", "google-maps")).toEqual({ status: "empty" });
		expect(coordinates("43.18", " ", "google-maps")).toEqual({ status: "empty" });
		expect(coordinates("", "-2.25", "google-maps")).toEqual({ status: "empty" });
	});

	it.each(["90.01", "-91", "abc", "43.1.2", "43,18,1", "-", "1e2", "43°"])(
		"refuses %j as a latitude",
		(latitude) => {
			expect(coordinates(latitude, "-2.25", "google-maps")).toEqual({
				status: "invalid",
				problems: [{ field: "latitude", reason: "range" }],
			});
		},
	);

	it.each(["180.5", "-181", "x"])("refuses %j as a longitude", (longitude) => {
		expect(coordinates("43.18", longitude, "google-maps")).toEqual({
			status: "invalid",
			problems: [{ field: "longitude", reason: "range" }],
		});
	});

	it("refuses a wrong coordinate even while the other is still empty, and both at once", () => {
		expect(coordinates("95", "", "google-maps")).toEqual({
			status: "invalid",
			problems: [{ field: "latitude", reason: "range" }],
		});
		expect(coordinates("95", "200", "google-maps")).toEqual({
			status: "invalid",
			problems: [
				{ field: "latitude", reason: "range" },
				{ field: "longitude", reason: "range" },
			],
		});
	});
});
