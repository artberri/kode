import { useCallback, useMemo, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { PasswordField } from "@/shared/ui/password-field";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Switch } from "@/shared/ui/switch";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { ContentOf, ContentProblem, WifiSecurity } from "../../../domain/qr-content";
import type { ContentFormProps } from "./content-form";

/** The securities, each label called when rendering so it follows the language. */
const SECURITIES: readonly { readonly value: WifiSecurity; readonly label: () => string }[] = [
	{ value: "wpa", label: () => "WPA/WPA2/WPA3" },
	{ value: "wep", label: () => "WEP" },
	{ value: "open", label: m.form_wifi_security_open },
];

const PASSWORD_RULES: Readonly<Record<Exclude<WifiSecurity, "open">, () => string>> = {
	wpa: m.form_wifi_password_rule_wpa,
	wep: m.form_wifi_password_rule_wep,
};

/** The securities with their labels, for the page being rendered. */
function useSecurities() {
	return useMemo(() => SECURITIES.map(({ value, label }) => ({ value, label: label() })), []);
}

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
			label={m.form_wifi_password_label()}
			value={value}
			onChange={onChange}
			onBlur={leaveField}
			hint={m.form_wifi_password_hint()}
			error={left && refuses(result, "password") ? PASSWORD_RULES[security]() : undefined}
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
	const securities = useSecurities();
	return (
		<>
			<TextField
				id="wifi-ssid"
				label={m.form_wifi_ssid_label()}
				value={content.ssid}
				onChange={changeSsid}
				autoComplete="off"
				placeholder={m.form_wifi_ssid_placeholder()}
				hint={m.form_wifi_ssid_hint()}
				error={refuses(result, "ssid") ? m.form_wifi_ssid_too_long() : undefined}
			/>
			<SegmentedControl
				name="wifi-security"
				legend={m.form_wifi_security_legend()}
				showLegend
				items={securities}
				value={content.security}
				onChange={changeSecurity}
				hint={m.form_wifi_security_hint()}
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
				label={m.form_wifi_hidden_label()}
				checked={content.hidden}
				onChange={changeHidden}
				hint={m.form_wifi_hidden_hint()}
			/>
		</>
	);
}
