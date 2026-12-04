import { siteHomeFor } from "@/shared/routing/host-routing";
import { Logo } from "@/shared/ui/logo";

import { COLUMN } from "../../column";
import { SiteFooter } from "../../site-footer";

// The pages someone signed out sees on the app host: sign-up, sign-in and the code page. The logo
// goes to the site's home page, since `/` here is the dashboard.

export default function SignedOutLayout({ children }: LayoutProps<"/dashboard">) {
	return (
		<div className="flex min-h-screen flex-col">
			<header className={`${COLUMN} py-[22px]`}>
				<Logo
					href={siteHomeFor(process.env.NODE_ENV === "development", process.env["PORT"])}
				/>
			</header>
			{children}
			<SiteFooter />
		</div>
	);
}
