import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";

import { RequestForm } from "@/accounts/infrastructure/ui/request-form";
import { SIGN_IN_PAGE } from "@/accounts/infrastructure/web/paths";
import { m } from "@/shared/i18n/paraglide/messages";
import { siteHomeFor } from "@/shared/routing/host-routing";
import { Icon } from "@/shared/ui/icon";

import { requestSignUp } from "../../sign-in-actions";
import { AccountHeading, AccountPage, Eyebrow, OtherPage } from "../account-page";
import { redirectSignedIn } from "../redirect-signed-in";

export function generateMetadata(): Metadata {
	return { title: m.dashboard_sign_up_title(), robots: { index: false } };
}

const POINTS = [
	m.dashboard_sign_up_point_passwordless,
	m.dashboard_sign_up_point_free,
	m.dashboard_sign_up_point_privacy,
] as const;

/** Signing up: an address, and a code emailed to it. A signed-in browser goes to the dashboard. */
export default async function SignUp() {
	await redirectSignedIn();
	return (
		<AccountPage
			heading={
				<>
					<Eyebrow>{m.dashboard_sign_up_eyebrow()}</Eyebrow>
					<AccountHeading
						lead={m.dashboard_sign_up_heading_lead()}
						highlight={m.dashboard_sign_up_heading_highlight()}
					/>
				</>
			}
			details={
				<>
					<p className="m-0 max-w-[520px] text-lead text-ink-muted">
						{m.dashboard_sign_up_lead()}
					</p>
					<ul
						// oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari drops the list role from a list-style: none list unless it is explicit
						role="list"
						className="m-0 mt-1.5 flex list-none flex-col gap-3.5 p-0"
					>
						{POINTS.map((point) => (
							<li key={point()} className="flex items-center gap-space-3">
								<span className="inline-flex size-8 flex-none items-center justify-center rounded-full border-2 border-ink bg-mint">
									<Icon name="check" size={16} />
								</span>
								{point()}
							</li>
						))}
					</ul>
				</>
			}
			stamp={m.dashboard_sign_up_stamp()}
		>
			<RequestForm
				kind="sign-up"
				action={requestSignUp}
				siteKey={getCloudflareContext().env.TURNSTILE_SITE_KEY}
				siteHome={siteHomeFor(process.env.NODE_ENV === "development", process.env["PORT"])}
			/>
			<OtherPage
				question={m.dashboard_sign_up_have_account()}
				link={m.dashboard_sign_up_sign_in_link()}
				href={SIGN_IN_PAGE}
			/>
		</AccountPage>
	);
}
