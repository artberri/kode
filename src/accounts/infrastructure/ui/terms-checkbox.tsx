import { m } from "@/shared/i18n/paraglide/messages";
import { Checkbox } from "@/shared/ui/checkbox";

import { TERMS_FIELD } from "../web/form-fields";

export interface TermsCheckboxProps {
	/**
	 * The site's address (`siteHomeFor`), which the links go into: on the app host, a bare
	 * `/baldintzak` is the dashboard's.
	 */
	readonly siteHome: string;
	readonly checked: boolean;
	readonly onChange: (checked: boolean) => void;
	/** Whether the last post came without it ticked. */
	readonly refused: boolean;
}

/**
 * The sign-up form's box accepting the terms of use, having read the privacy policy, with a link
 * to each page on the site; one message per run of the label, so the links keep their markup.
 */
export function TermsCheckbox({ siteHome, checked, onChange, refused }: TermsCheckboxProps) {
	return (
		<Checkbox
			id={TERMS_FIELD}
			name={TERMS_FIELD}
			checked={checked}
			onChange={onChange}
			required
			error={refused ? m.dashboard_sign_up_terms_required() : undefined}
		>
			<a href={`${siteHome}baldintzak`}>{m.dashboard_sign_up_terms_link()}</a>{" "}
			{m.dashboard_sign_up_terms_accept()}{" "}
			<a href={`${siteHome}pribatutasuna`}>{m.dashboard_sign_up_privacy_link()}</a>{" "}
			{m.dashboard_sign_up_privacy_read()}
		</Checkbox>
	);
}
