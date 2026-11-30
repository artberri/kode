import { useCallback, useMemo, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { ContentOf, LocationMap, LocationMode } from "../../../domain/qr-content";
import type { ContentFormProps } from "./content-form";
import { problemOf } from "./problem-of";
import { tooLongError } from "./too-long-error";

/** The modes, each label called when rendering so it follows the language. */
const MODES: readonly { readonly value: LocationMode; readonly label: () => string }[] = [
	{ value: "address", label: m.form_location_mode_address },
	{ value: "coordinates", label: m.form_location_mode_coordinates },
];

const MAPS: readonly { readonly value: LocationMap; readonly label: string }[] = [
	{ value: "google-maps", label: "Google Maps" },
	{ value: "openstreetmap", label: "OpenStreetMap" },
];

const COORDINATES = {
	latitude: {
		label: m.form_location_latitude_label,
		example: m.form_location_latitude_example,
		error: m.form_location_latitude_error,
	},
	longitude: {
		label: m.form_location_longitude_label,
		example: m.form_location_longitude_example,
		error: m.form_location_longitude_error,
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
			label={label()}
			value={value}
			onChange={onChange}
			onBlur={leaveField}
			autoComplete="off"
			placeholder={example()}
			error={left && problemOf(result, axis) !== undefined ? error() : undefined}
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
			{m.form_location_try_link()}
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
			label={m.form_location_address_label()}
			value={content.address}
			onChange={changeAddress}
			autoComplete="street-address"
			placeholder={m.form_location_address_placeholder()}
			hint={m.form_location_address_hint()}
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
	const modes = useMemo(() => MODES.map(({ value, label }) => ({ value, label: label() })), []);
	return (
		<>
			<SegmentedControl
				name="location-mode"
				legend={m.form_location_mode_legend()}
				showLegend
				items={modes}
				value={content.mode}
				onChange={changeMode}
			/>
			<PlaceFields {...props} />
			<SegmentedControl
				name="location-map"
				legend={m.form_location_map_legend()}
				showLegend
				items={MAPS}
				value={content.map}
				onChange={changeMap}
				hint={m.form_location_map_hint()}
			/>
			<TryLink result={result} />
		</>
	);
}
