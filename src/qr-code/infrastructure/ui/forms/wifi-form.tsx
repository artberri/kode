import { useCallback, useState } from "react";

import { PasswordField } from "@/shared/ui/password-field";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Switch } from "@/shared/ui/switch";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { ContentOf, ContentProblem, WifiSecurity } from "../../../domain/qr-content";
import type { ContentFormProps } from "./content-form";

const SECURITIES: readonly { readonly value: WifiSecurity; readonly label: string }[] = [
	{ value: "wpa", label: "WPA/WPA2/WPA3" },
	{ value: "wep", label: "WEP" },
	{ value: "open", label: "Irekia" },
];

const PASSWORD_RULES: Readonly<Record<Exclude<WifiSecurity, "open">, string>> = {
	wpa: "WPA pasahitzak 8 eta 63 karaktere artean ditu.",
	wep: "WEP pasahitzak 5 edo 13 karaktere ditu, edo 10 edo 26 zifra hamaseitar.",
};

function refuses(result: DesignQrCodeResult, field: ContentProblem["field"]): boolean {
	return (
		result.status === "invalid" && result.problems.some((problem) => problem.field === field)
	);
}

/** Changes one of the network's fields, keeping the others. */
function useWifiField<Key extends "ssid" | "security" | "password" | "hidden">(
	content: ContentOf<"wifi">,
	onChange: (content: ContentOf<"wifi">) => void,
	key: Key,
) {
	return useCallback(
		(value: ContentOf<"wifi">[Key]) => {
			onChange({ ...content, [key]: value });
		},
		[onChange, content, key],
	);
}

/** The password, for a secured network. A half-typed one is only called wrong once left. */
function NetworkPassword({
	security,
	value,
	onChange,
	result,
}: {
	readonly security: Exclude<WifiSecurity, "open">;
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly result: DesignQrCodeResult;
}) {
	const [left, setLeft] = useState(false);
	const leaveField = useCallback(() => {
		setLeft(true);
	}, []);
	return (
		<PasswordField
			id="wifi-password"
			label="Pasahitza"
			value={value}
			onChange={onChange}
			onBlur={leaveField}
			hint="Pasahitza ez da zure gailutik ateratzen: QRa hemen bertan sortzen da."
			error={left && refuses(result, "password") ? PASSWORD_RULES[security] : undefined}
		/>
	);
}

/**
 * Wifi: the network's name, how it is secured, its password unless it is open, and whether it
 * hides its name. The password stays while the network is open, so it comes back.
 */
export function WifiForm({ content, onChange, result }: ContentFormProps<"wifi">) {
	const changeSsid = useWifiField(content, onChange, "ssid");
	const changeSecurity = useWifiField(content, onChange, "security");
	const changePassword = useWifiField(content, onChange, "password");
	const changeHidden = useWifiField(content, onChange, "hidden");
	return (
		<>
			<TextField
				id="wifi-ssid"
				label="Sarearen izena"
				value={content.ssid}
				onChange={changeSsid}
				autoComplete="off"
				placeholder="Kafetegia_Wifi"
				hint="Mugikorraren wifi zerrendan agertzen den bezala, maiuskulak barne."
				error={
					refuses(result, "ssid")
						? "Izen luzeegia: gehienez 32 byte, eta azentudun letra batek bi hartzen ditu."
						: undefined
				}
			/>
			<SegmentedControl
				name="wifi-security"
				legend="Segurtasuna"
				showLegend
				items={SECURITIES}
				value={content.security}
				onChange={changeSecurity}
				hint="Ez badakizu, utzi WPA: gaur egungo sare gehienek hori erabiltzen dute."
			/>
			{content.security !== "open" && (
				<NetworkPassword
					security={content.security}
					value={content.password}
					onChange={changePassword}
					result={result}
				/>
			)}
			<Switch
				id="wifi-hidden"
				label="Sare ezkutua da"
				checked={content.hidden}
				onChange={changeHidden}
				hint="Aktibatu bakarrik zure sarea wifi zerrendan agertzen ez bada."
			/>
		</>
	);
}
