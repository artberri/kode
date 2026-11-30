import { m } from "../i18n/paraglide/messages";

/** " (aukerakoa)" after an optional field's label. Mark the optional fields, never the required ones. */
export function OptionalMark() {
	return (
		<span className="text-small font-medium text-ink-muted"> {m.shared_field_optional()}</span>
	);
}
