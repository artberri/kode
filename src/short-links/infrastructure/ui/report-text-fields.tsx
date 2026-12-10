import { m } from "@/shared/i18n/paraglide/messages";
import { TextArea } from "@/shared/ui/text-area";
import { TextField } from "@/shared/ui/text-field";

import { REPORT_DESCRIPTION_MAX_LENGTH } from "../../domain/abuse-report";
import { REPORT_FIELDS, type ReportFormState } from "../web/report-handler";

/** The address field of the report form, with what the server said about it. */
export function ReportAddressField({
	value,
	onChange,
	status,
}: {
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly status: ReportFormState["status"];
}) {
	return (
		<TextField
			id="address"
			name={REPORT_FIELDS.address}
			label={m.report_address_label()}
			placeholder={m.report_address_placeholder()}
			hint={m.report_address_hint()}
			inputMode="url"
			value={value}
			onChange={onChange}
			error={status === "invalid-address" ? m.report_address_invalid() : undefined}
		/>
	);
}

/** The optional description of the report form, with what the server said about it. */
export function ReportDescriptionField({
	value,
	onChange,
	status,
}: {
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly status: ReportFormState["status"];
}) {
	return (
		<TextArea
			id="description"
			label={m.report_description_label()}
			placeholder={m.report_description_placeholder()}
			optional
			maxLength={REPORT_DESCRIPTION_MAX_LENGTH}
			value={value}
			onChange={onChange}
			error={status === "description-too-long" ? m.report_description_too_long() : undefined}
		/>
	);
}
