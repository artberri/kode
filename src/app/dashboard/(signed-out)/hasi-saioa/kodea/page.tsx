import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CodeForm } from "@/accounts/infrastructure/ui/code-form";
import { SIGN_IN_PAGE } from "@/accounts/infrastructure/web/paths";
import { codePageRedirect } from "@/accounts/infrastructure/web/sign-in-handlers";
import { m } from "@/shared/i18n/paraglide/messages";
import { Icon } from "@/shared/ui/icon";

import { cookieJar } from "../../../request-context";
import { completeByCode } from "../../../sign-in-actions";
import { AccountHeading, AccountPage } from "../../account-page";

export function generateMetadata(): Metadata {
	return { title: m.dashboard_code_title(), robots: { index: false } };
}

/** Typing the emailed code, in the browser that asked for it; any other goes to sign in. */
export default async function Code() {
	const to = codePageRedirect(await cookieJar());
	if (to !== undefined) {
		redirect(to);
	}
	return (
		<AccountPage
			heading={
				<>
					<span className="inline-flex size-16 -rotate-6 items-center justify-center self-start rounded-full border-firm border-ink bg-butter">
						<Icon name="mail" size={30} />
					</span>
					<AccountHeading
						lead={m.dashboard_code_heading_lead()}
						highlight={m.dashboard_code_heading_highlight()}
					/>
				</>
			}
			details={
				<>
					<p className="m-0 max-w-[520px] text-lead text-ink-muted">
						{m.dashboard_code_lead()}
					</p>
					<p className="m-0 text-small text-ink-muted">{m.dashboard_code_help()}</p>
				</>
			}
		>
			<CodeForm
				action={completeByCode}
				submitLabel={m.dashboard_code_submit()}
				askAgainHref={SIGN_IN_PAGE}
				withHint
			/>
		</AccountPage>
	);
}
