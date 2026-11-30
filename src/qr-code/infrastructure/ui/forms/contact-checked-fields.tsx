import { useCallback, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { InvalidLinkReason } from "../../../domain/parse-link";
import { problemOf } from "./problem-of";

const WEBSITE_ERRORS: Record<InvalidLinkReason, () => string> = {
	scheme: m.form_contact_website_error_scheme,
	host: m.form_contact_website_error_host,
	spaces: m.form_contact_website_error_spaces,
	"too-long": m.form_contact_website_error_too_long,
};

/** Says a half-typed value is wrong only once its field is left. */
function useLeft() {
	const [left, setLeft] = useState(false);
	const leave = useCallback(() => {
		setLeft(true);
	}, []);
	return [left, leave] as const;
}

/** A card's email, by E-maila's rule, called wrong once left. */
export function EmailField({
	value,
	onChange,
	result,
}: {
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly result: DesignQrCodeResult;
}) {
	const [left, leave] = useLeft();
	const refused = left && problemOf(result, "email") !== undefined;
	return (
		<TextField
			id="contact-email"
			label={m.form_contact_email_label()}
			optional
			type="email"
			inputMode="email"
			autoComplete="email"
			value={value}
			onChange={onChange}
			onBlur={leave}
			placeholder={m.form_contact_email_placeholder()}
			error={refused ? m.form_common_email_invalid() : undefined}
		/>
	);
}

/** A card's website, by Esteka's rule. */
export function WebsiteField({
	value,
	onChange,
	result,
}: {
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly result: DesignQrCodeResult;
}) {
	const [left, leave] = useLeft();
	const problem = problemOf(result, "website");
	// "kafetegia" is a host without a dot until ".eus" is typed: only call it wrong once left.
	const shown = problem !== undefined && (left || problem.reason !== "host");
	return (
		<TextField
			id="contact-website"
			label={m.form_contact_website_label()}
			optional
			inputMode="url"
			autoComplete="url"
			prefix="https://"
			value={value}
			onChange={onChange}
			onBlur={leave}
			placeholder={m.form_contact_website_placeholder()}
			{...(shown
				? { error: WEBSITE_ERRORS[problem.reason]() }
				: { hint: m.form_contact_website_hint() })}
		/>
	);
}
