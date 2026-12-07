import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";

import { SIGN_OUT_PATH } from "../web/paths";

export interface SignOutFormProps {
	/** `button`, an outline button (the default), or `item`, a plain row with an icon, as at the foot of the dashboard's sidebar. */
	readonly appearance?: "button" | "item";
}

const ITEM =
	"flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-pill border-0 bg-transparent px-3.5 " +
	"font-body text-[15px] font-bold text-ink hover:bg-surface-raised " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

/**
 * Signing out: a form that posts to `/amaitu-saioa`, never a link, so nothing a page links to or
 * prefetches can sign the browser out. It works without JavaScript.
 */
export function SignOutForm({ appearance = "button" }: SignOutFormProps) {
	return (
		<form method="post" action={SIGN_OUT_PATH} className="m-0">
			{appearance === "item" ? (
				<button type="submit" className={ITEM}>
					<Icon name="logout" />
					{m.dashboard_sign_out()}
				</button>
			) : (
				<Button type="submit" variant="outline">
					{m.dashboard_sign_out()}
				</Button>
			)}
		</form>
	);
}
