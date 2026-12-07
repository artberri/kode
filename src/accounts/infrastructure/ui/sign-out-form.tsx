import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";

import { SIGN_OUT_PATH } from "../web/paths";

/**
 * Signing out: a form that posts to `/amaitu-saioa`, never a link, so nothing a page links to or
 * prefetches can sign the browser out. It works without JavaScript.
 */
export function SignOutForm() {
	return (
		<form method="post" action={SIGN_OUT_PATH}>
			<Button type="submit" variant="outline">
				{m.dashboard_sign_out()}
			</Button>
		</form>
	);
}
