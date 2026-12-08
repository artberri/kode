import { siteHomeFor } from "@/shared/routing/host-routing";
import { Logo } from "@/shared/ui/logo";

import { COLUMN } from "../../column";
import { SiteFooter } from "../../site-footer";

// The pages someone signed out sees on the app host: sign-up, sign-in and the code page. The logo
// and the footer's legal links go to the site, since `/` here is the dashboard.

export default function SignedOutLayout({ children }: LayoutProps<"/dashboard">) {
	const siteHome = siteHomeFor(process.env.NODE_ENV === "development", process.env["PORT"]);
	return (
		<div className="flex min-h-screen flex-col">
			<header className={`${COLUMN} py-[22px]`}>
				<Logo href={siteHome} />
			</header>
			{children}
			<SiteFooter siteHome={siteHome} />
		</div>
	);
}
