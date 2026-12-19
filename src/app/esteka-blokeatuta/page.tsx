import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { Logo } from "@/shared/ui/logo";
import { BlockedLink } from "@/short-links/infrastructure/ui/blocked-link";
import { BLOCKED_LINK_CODE_PARAM } from "@/short-links/infrastructure/web/paths";

import { COLUMN } from "../column";

export function generateMetadata(): Metadata {
	return {
		title: m.blocked_link_title(),
		description: m.blocked_link_description(),
		robots: { index: false },
	};
}

/**
 * Where the redirect Worker sends a visitor of a blocked short link, at kode.eus/esteka-blokeatuta,
 * with the link's code in `?k=` for the report form.
 */
export default async function BlockedLinkPage({ searchParams }: PageProps<"/esteka-blokeatuta">) {
	const code = (await searchParams)[BLOCKED_LINK_CODE_PARAM];
	return (
		<div className="flex min-h-dvh flex-col">
			<header className={`${COLUMN} py-[22px]`}>
				<Logo href="/" />
			</header>
			<main className="flex flex-1 items-center justify-center px-space-4 pt-space-8 pb-[96px]">
				<BlockedLink code={typeof code === "string" ? code : undefined} />
			</main>
		</div>
	);
}
