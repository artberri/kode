import type { ReactNode } from "react";

import { Logo } from "@/shared/ui/logo";

import { COLUMN } from "./column";
import { SiteFooter } from "./site-footer";

/**
 * A site page that is one long document, such as the terms: the logo, the text and the footer. From
 * `lg` up the text takes the column's left track and the table of contents the right one, where it
 * stays in view while the text scrolls; every child but the contents goes in the left track.
 */
export function DocumentPage({ children }: { readonly children: ReactNode }) {
	return (
		<>
			<header className={`${COLUMN} py-[22px]`}>
				<Logo href="/" />
			</header>
			<main className={`${COLUMN} pb-space-10`}>
				<article className="pt-space-6 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-x-space-9 lg:[&>:not(nav)]:col-start-1">
					{children}
				</article>
			</main>
			<SiteFooter />
		</>
	);
}
