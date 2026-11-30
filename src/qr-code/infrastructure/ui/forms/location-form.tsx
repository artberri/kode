import { useCallback, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { ContentOf, LocationMap, LocationMode } from "../../../domain/qr-content";
import type { ContentFormProps } from "./content-form";
import { problemOf } from "./problem-of";
import { tooLongError } from "./too-long-error";

const MODES: readonly { readonly value: LocationMode; readonly label: string }[] = [
	{ value: "address", label: "Helbidea" },
	{ value: "coordinates", label: "Koordenatuak" },
];

const MAPS: readonly { readonly value: LocationMap; readonly label: string }[] = [
	{ value: "google-maps", label: "Google Maps" },
	{ value: "openstreetmap", label: "OpenStreetMap" },
];

const COORDINATES = {
	latitude: {
		label: "Latitudea",
		example: "43,1849",
		error: "Latitudeak -90 eta 90 artean egon behar du. Adibidez: 43,1849",
	},
	longitude: {
		label: "Longitudea",
		example: "-2,2567",
		error: "Longitudeak -180 eta 180 artean egon behar du. Adibidez: -2,2567",
	},
} as const;

type LocationKey = Exclude<keyof ContentOf<"location">, "type">;

/** Changes one of the location's fields, keeping the others. */
function useLocationField<Key extends LocationKey>(
	content: ContentOf<"location">,
	onChange: (content: ContentOf<"location">) => void,
	key: Key,
) {
	return useCallback(
		(value: ContentOf<"location">[Key]) => {
			onChange({ ...content, [key]: value });
		},
		[onChange, content, key],
	);
}

/** One coordinate. "-" is half a number while typing: only call it wrong once the field is left. */
function CoordinateField({
	axis,
	value,
	onChange,
	result,
}: {
	readonly axis: keyof typeof COORDINATES;
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly result: DesignQrCodeResult;
}) {
	const [left, setLeft] = useState(false);
	const leaveField = useCallback(() => {
		setLeft(true);
	}, []);
	const { label, example, error } = COORDINATES[axis];
	return (
		<TextField
			id={`location-${axis}`}
			label={label}
			value={value}
			onChange={onChange}
			onBlur={leaveField}
			autoComplete="off"
			placeholder={example}
			error={left && problemOf(result, axis) !== undefined ? error : undefined}
		/>
	);
}

/** The encoded link, to check it opens the right place before printing it. */
function TryLink({ result }: { readonly result: DesignQrCodeResult }) {
	if (result.status !== "ready" || result.encoded.type !== "location") {
		return null;
	}
	return (
		<a
			href={result.encoded.payload}
			target="_blank"
			rel="noopener noreferrer"
			className="self-start text-small font-bold text-ink hover:text-violet"
		>
			Probatu esteka nabigatzailean
		</a>
	);
}

/** The address, or Latitudea and Longitudea side by side, by the chosen mode. */
function PlaceFields({ content, onChange, result }: ContentFormProps<"location">) {
	const changeAddress = useLocationField(content, onChange, "address");
	const changeLatitude = useLocationField(content, onChange, "latitude");
	const changeLongitude = useLocationField(content, onChange, "longitude");
	return content.mode === "address" ? (
		<TextField
			id="location-address"
			label="Helbidea"
			value={content.address}
			onChange={changeAddress}
			autoComplete="street-address"
			placeholder="Kultur Etxea, Azpeitia"
			hint="Mapan bilatuko den bezala: lekua, kalea, herria."
			error={tooLongError(result, m.form_location_address_too_long)}
		/>
	) : (
		<div className="grid gap-space-5 min-[480px]:grid-cols-2">
			<CoordinateField
				axis="latitude"
				value={content.latitude}
				onChange={changeLatitude}
				result={result}
			/>
			<CoordinateField
				axis="longitude"
				value={content.longitude}
				onChange={changeLongitude}
				result={result}
			/>
		</div>
	);
}

/**
 * Kokapena: an address or its coordinates, and the map to open it in, with a link to try it. Each
 * mode keeps what was typed in the other, so switching back brings it.
 */
export function LocationForm(props: ContentFormProps<"location">) {
	const { content, onChange, result } = props;
	const changeMode = useLocationField(content, onChange, "mode");
	const changeMap = useLocationField(content, onChange, "map");
	return (
		<>
			<SegmentedControl
				name="location-mode"
				legend="Nola adierazi lekua"
				showLegend
				items={MODES}
				value={content.mode}
				onChange={changeMode}
			/>
			<PlaceFields {...props} />
			<SegmentedControl
				name="location-map"
				legend="Zein mapatan ireki"
				showLegend
				items={MAPS}
				value={content.map}
				onChange={changeMap}
				hint="Google Maps-ek mugikor gehienetan mapen aplikazioa irekitzen du."
			/>
			<TryLink result={result} />
		</>
	);
}
