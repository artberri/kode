import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { Logo } from "@/shared/ui/logo";
import { PausedLink } from "@/short-links/infrastructure/ui/paused-link";
import { PAUSED_LINK_CODE_PARAM } from "@/short-links/infrastructure/web/paths";

import { COLUMN } from "../column";

export function generateMetadata(): Metadata {
	return {
		title: m.paused_link_title(),
		description: m.paused_link_description(),
		robots: { index: false },
	};
}

/**
 * Where the redirect Worker sends a visitor of a paused short link, at kode.eus/esteka-etenda, with
 * the link's code in `?k=` for the report form.
 */
export default async function PausedLinkPage({ searchParams }: PageProps<"/esteka-etenda">) {
	const code = (await searchParams)[PAUSED_LINK_CODE_PARAM];
	return (
		<div className="flex min-h-dvh flex-col">
			<header className={`${COLUMN} py-[22px]`}>
				<Logo href="/" />
			</header>
			<main className="flex flex-1 items-center justify-center px-space-4 pt-space-8 pb-[96px]">
				<PausedLink code={typeof code === "string" ? code : undefined} />
			</main>
		</div>
	);
}
