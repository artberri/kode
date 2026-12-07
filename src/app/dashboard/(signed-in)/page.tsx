import type { Metadata } from "next";

import { SignOutForm } from "@/accounts/infrastructure/ui/sign-out-form";
import { m } from "@/shared/i18n/paraglide/messages";
import { Logo } from "@/shared/ui/logo";

import { COLUMN } from "../../column";

// Served on the app host, at its root: next.config.ts rewrites every path there to this segment
// (docs/decisions/0008). Its layout lets only signed-in browsers in. A placeholder until the
// dashboard arrives, with the sign-out button until the shell (plan 05) moves it into its menu.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_placeholder_title(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

export default function Dashboard() {
	return (
		<>
			<header className={`${COLUMN} flex items-center justify-between gap-space-4 py-[22px]`}>
				<Logo href="/" />
				<SignOutForm />
			</header>
			<main className={`${COLUMN} flex flex-col gap-space-4 py-space-10`}>
				<h1 className="m-0 font-display text-[length:clamp(32px,4vw,var(--text-display-lg))] leading-(--text-display-lg--line-height) font-extrabold tracking-(--text-display-lg--letter-spacing)">
					{m.dashboard_placeholder_title()}
				</h1>
				<p className="m-0 max-w-[560px] text-ink-muted">{m.dashboard_placeholder_lead()}</p>
			</main>
		</>
	);
}
