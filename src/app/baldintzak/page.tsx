import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";

import { DocumentPage } from "../document-page";
import Terms from "./terms.eu.mdx";

export function generateMetadata(): Metadata {
	return {
		title: m.legal_terms_title(),
		description: m.legal_terms_description(),
	};
}

/** The terms of use, at kode.eus/baldintzak. The text is the MDX file beside it. */
export default function TermsPage() {
	return (
		<DocumentPage>
			<Terms />
		</DocumentPage>
	);
}
