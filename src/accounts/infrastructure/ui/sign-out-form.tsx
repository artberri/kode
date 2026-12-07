import { m } from "@/shared/i18n/paraglide/messages";
import { AccountMenuButton } from "@/shared/ui/account-menu";
import { Button } from "@/shared/ui/button";

import { SIGN_OUT_PATH } from "../web/paths";

export interface SignOutFormProps {
	/** `button`, an outline button (the default), or `menu-item`, an item of the `AccountMenu`. */
	readonly appearance?: "button" | "menu-item";
}

/**
 * Signing out: a form that posts to `/amaitu-saioa`, never a link, so nothing a page links to or
 * prefetches can sign the browser out. It works without JavaScript.
 */
export function SignOutForm({ appearance = "button" }: SignOutFormProps) {
	return (
		<form method="post" action={SIGN_OUT_PATH} className="m-0">
			{appearance === "menu-item" ? (
				<AccountMenuButton type="submit" icon="logout">
					{m.dashboard_sign_out()}
				</AccountMenuButton>
			) : (
				<Button type="submit" variant="outline">
					{m.dashboard_sign_out()}
				</Button>
			)}
		</form>
	);
}
