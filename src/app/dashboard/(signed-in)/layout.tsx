import { SignOutForm } from "@/accounts/infrastructure/ui/sign-out-form";
import { m } from "@/shared/i18n/paraglide/messages";
import { AccountMenu, AccountMenuLink } from "@/shared/ui/account-menu";
import { Logo } from "@/shared/ui/logo";

import { SectionNav } from "./section-nav";
import { signedInSession } from "./session";

// The pages only a signed-in browser sees: any other goes to the sign-in page. It sets no cookie
// (a Server Component can't): reading the session renews it in the store only. The shell is a
// sidebar from `lg` up, and a top bar with a tab bar at the bottom below it.

export default async function SignedInLayout({ children }: LayoutProps<"/dashboard">) {
	const { email } = await signedInSession();
	return (
		<div className="min-h-screen lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
			<aside
				className={
					"sticky top-0 z-10 flex items-center justify-between gap-space-4 border-b-2 border-line bg-surface " +
					"px-space-4 py-3 lg:h-screen lg:flex-col lg:items-stretch lg:justify-start lg:gap-7 " +
					"lg:border-r-2 lg:border-b-0 lg:px-5 lg:py-6"
				}
			>
				<Logo href="/" size={38} className="lg:px-2" />
				<SectionNav className="lg:flex-1" />
				<AccountMenu email={email}>
					<AccountMenuLink href="/ezarpenak" icon="settings">
						{m.dashboard_nav_settings()}
					</AccountMenuLink>
					<SignOutForm appearance="menu-item" />
				</AccountMenu>
			</aside>
			<main className="px-space-4 pt-space-8 pb-32 lg:px-14 lg:pt-12 lg:pb-24">
				<div className="mx-auto max-w-[1040px]">{children}</div>
			</main>
		</div>
	);
}
