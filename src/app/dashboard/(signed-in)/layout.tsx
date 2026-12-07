import { SignOutForm } from "@/accounts/infrastructure/ui/sign-out-form";
import { Logo } from "@/shared/ui/logo";
import { PageSwitcher, type PageSwitcherPage } from "@/shared/ui/page-switcher";

import { SectionNav } from "./section-nav";
import { signedInSession } from "./session";

// The pages only a signed-in browser sees: any other goes to the sign-in page. It sets no cookie
// (a Server Component can't): reading the session renews it in the store only. The shell is a
// sidebar from `lg` up, and a top bar with a tab bar at the bottom below it.

/** How many bio pages an account may have (docs/MVP.md); the bio-pages slice will own it. */
const MAX_BIO_PAGES = 3;

/**
 * The account's bio pages. They arrive with their epic: until then an account has none, so the
 * switcher offers only "Orri berria", disabled, and the sidebar has no "Ireki orria" link.
 */
const BIO_PAGES: readonly PageSwitcherPage[] = [];

export default async function SignedInLayout({ children }: LayoutProps<"/dashboard">) {
	await signedInSession();
	return (
		<div className="min-h-screen lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
			<aside
				className={
					"sticky top-0 z-10 flex items-center justify-between gap-space-4 border-b-2 border-line bg-surface " +
					"px-space-4 py-3 lg:h-screen lg:flex-col lg:items-stretch lg:justify-start lg:gap-5 " +
					"lg:border-r-2 lg:border-b-0 lg:px-5 lg:py-6"
				}
			>
				<Logo href="/" size={38} className="lg:px-2" />
				<PageSwitcher pages={BIO_PAGES} limit={MAX_BIO_PAGES}>
					<SignOutForm appearance="item" />
				</PageSwitcher>
				<SectionNav className="lg:flex-1" />
				<div className="hidden lg:flex lg:flex-col lg:gap-2">
					<SignOutForm appearance="item" />
				</div>
			</aside>
			<main className="px-space-4 pt-space-8 pb-32 lg:px-14 lg:pt-12 lg:pb-24">
				<div className="mx-auto max-w-[1040px]">{children}</div>
			</main>
		</div>
	);
}
