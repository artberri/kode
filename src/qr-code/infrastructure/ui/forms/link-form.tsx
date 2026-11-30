import { useCallback, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { UrlField } from "@/shared/ui/url-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { InvalidLinkReason } from "../../../domain/parse-link";
import type { ContentProblem } from "../../../domain/qr-content";
import type { ContentFormProps } from "./content-form";

/** What is wrong with a link, for every field that takes one by Esteka's rule. */
export const LINK_ERRORS: Record<InvalidLinkReason, () => string> = {
	scheme: m.form_common_link_error_scheme,
	host: m.form_common_link_error_host,
	spaces: m.form_common_link_error_spaces,
	"too-long": m.form_common_link_error_too_long,
};

/** The link's own reason; a payload over the byte limit reads as a link that is too long. */
function linkReason(problems: readonly ContentProblem[]): InvalidLinkReason {
	const [problem] = problems;
	return problem?.field === "link" ? problem.reason : "too-long";
}

type FieldMessages =
	| { readonly hint: string }
	| { readonly success: string }
	| { readonly error: string };

function fieldMessages(result: DesignQrCodeResult, left: boolean): FieldMessages {
	if (result.status === "empty") {
		return { hint: m.form_link_hint_empty() };
	}
	if (result.status === "ready" && result.encoded.type === "link") {
		const { link, schemeAdded } = result.encoded;
		return schemeAdded
			? { success: m.form_link_success_scheme_added({ link }) }
			: { success: m.form_link_success({ link }) };
	}
	const reason = linkReason(result.status === "invalid" ? result.problems : []);
	// "kode" is a host without a dot until ".eus" is typed: only call it wrong once the field is left.
	return reason === "host" && !left
		? { hint: m.form_link_hint_example() }
		: { error: LINK_ERRORS[reason]() };
}

/** Esteka: the link field, with what the code will open or why it can't. */
export function LinkForm({ content, onChange, result }: ContentFormProps<"link">) {
	const [left, setLeft] = useState(false);
	const leaveField = useCallback(() => {
		setLeft(true);
	}, []);
	const changeLink = useCallback(
		(link: string) => {
			onChange({ type: "link", link });
		},
		[onChange],
	);
	return (
		<UrlField
			id="link"
			label={m.form_link_label()}
			value={content.link}
			onChange={changeLink}
			onBlur={leaveField}
			{...fieldMessages(result, left)}
		/>
	);
}
