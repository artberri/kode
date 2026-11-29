import type { ContentEncoding, ContentOf, ContentProblem } from "../qr-content";

/** Decimal degrees with an optional sign and a comma or a point: "-2,2567", "43.", ".5". */
const DECIMAL = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/u;

const LIMITS = { latitude: 90, longitude: 180 } as const;

type Axis = keyof typeof LIMITS;

type ReadCoordinate =
	| { readonly status: "blank" }
	| { readonly status: "invalid"; readonly problem: ContentProblem }
	| { readonly status: "valid"; readonly degrees: string };

/**
 * One coordinate as the map takes it, with a point and no "+": "43,1849" is "43.1849". Built from
 * the text, not from the number, which would write a tiny one as "5e-7".
 */
function readCoordinate(axis: Axis, typed: string): ReadCoordinate {
	const trimmed = typed.trim();
	if (trimmed === "") {
		return { status: "blank" };
	}
	const degrees = DECIMAL.test(trimmed)
		? trimmed
				.replace(",", ".")
				.replace(/^\+/u, "")
				.replace(/^(-?)\./u, "$10.")
				.replace(/\.$/u, "")
		: "";
	if (degrees === "" || !(Math.abs(Number(degrees)) <= LIMITS[axis])) {
		return { status: "invalid", problem: { field: axis, reason: "range" } };
	}
	return { status: "valid", degrees };
}

function search(map: ContentOf<"location">["map"], query: string): string {
	const encoded = encodeURIComponent(query);
	return map === "google-maps"
		? `https://www.google.com/maps/search/?api=1&query=${encoded}`
		: `https://www.openstreetmap.org/search?query=${encoded}`;
}

function encodeAddress({ address, map }: ContentOf<"location">): ContentEncoding {
	const label = address.trim();
	if (label === "") {
		return { status: "empty" };
	}
	return {
		status: "valid",
		encoded: { type: "location", payload: search(map, label), mode: "address", label },
	};
}

/**
 * Coordinates: a wrong one is refused even while the other is blank, so it is said as soon as the
 * field is left.
 */
function encodeCoordinates({ latitude, longitude, map }: ContentOf<"location">): ContentEncoding {
	const lat = readCoordinate("latitude", latitude);
	const lng = readCoordinate("longitude", longitude);
	const problems = [lat, lng].flatMap((read) =>
		read.status === "invalid" ? [read.problem] : [],
	);
	if (problems.length > 0) {
		return { status: "invalid", problems };
	}
	if (lat.status !== "valid" || lng.status !== "valid") {
		return { status: "empty" };
	}
	const payload =
		map === "google-maps"
			? search(map, `${lat.degrees},${lng.degrees}`)
			: `https://www.openstreetmap.org/?mlat=${lat.degrees}&mlon=${lng.degrees}#map=17/${lat.degrees}/${lng.degrees}`;
	return {
		status: "valid",
		encoded: {
			type: "location",
			payload,
			mode: "coordinates",
			label: `${lat.degrees}, ${lng.degrees}`,
		},
	};
}

/**
 * A place as a map link: Google Maps' search URL, or OpenStreetMap's search for an address and a
 * pin at zoom 17 for coordinates. The query is percent-encoded.
 */
export function encodeLocation(content: ContentOf<"location">): ContentEncoding {
	return content.mode === "address" ? encodeAddress(content) : encodeCoordinates(content);
}
