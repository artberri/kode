import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";

import { RequestForm } from "@/accounts/infrastructure/ui/request-form";
import { SIGN_UP_PAGE } from "@/accounts/infrastructure/web/paths";
import { m } from "@/shared/i18n/paraglide/messages";

import { requestSignIn } from "../../sign-in-actions";
import { AccountHeading, AccountPage, Eyebrow, OtherPage } from "../account-page";
import { redirectSignedIn } from "../redirect-signed-in";

export function generateMetadata(): Metadata {
	return { title: m.dashboard_sign_in_title(), robots: { index: false } };
}

/** Signing in: the account's address, and a code emailed to it. A signed-in browser goes to the dashboard. */
export default async function SignIn() {
	await redirectSignedIn();
	return (
		<AccountPage
			heading={
				<>
					<Eyebrow>{m.dashboard_sign_in_eyebrow()}</Eyebrow>
					<AccountHeading
						lead={m.dashboard_sign_in_heading_lead()}
						highlight={m.dashboard_sign_in_heading_highlight()}
					/>
				</>
			}
			details={
				<>
					<p className="m-0 max-w-[520px] text-lead text-ink-muted">
						{m.dashboard_sign_in_lead()}
					</p>
					<p className="m-0 text-small text-ink-muted">{m.dashboard_sign_in_note()}</p>
				</>
			}
		>
			<RequestForm
				kind="sign-in"
				action={requestSignIn}
				siteKey={getCloudflareContext().env.TURNSTILE_SITE_KEY}
			/>
			<OtherPage
				question={m.dashboard_sign_in_no_account()}
				link={m.dashboard_sign_in_sign_up_link()}
				href={SIGN_UP_PAGE}
			/>
		</AccountPage>
	);
}
