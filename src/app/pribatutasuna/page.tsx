import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";

import { DocumentPage } from "../document-page";
import Privacy from "./privacy.eu.mdx";

export function generateMetadata(): Metadata {
	return {
		title: m.legal_privacy_title(),
		description: m.legal_privacy_description(),
	};
}

/** The privacy policy, cookies included, at kode.eus/pribatutasuna. The text is the MDX file beside it. */
export default function PrivacyPage() {
	return (
		<DocumentPage>
			<Privacy />
		</DocumentPage>
	);
}
