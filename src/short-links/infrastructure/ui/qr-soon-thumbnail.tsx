import { m } from "@/shared/i18n/paraglide/messages";
import { Icon } from "@/shared/ui/icon";

import { linkQrPagePath } from "../web/paths";
import { SoonTag } from "./soon-tag";

export interface QrSoonThumbnailProps {
	readonly code: string;
	/** The link's name, for the thumbnail's accessible name. */
	readonly name: string;
	/** The side in px: 76 on a card, 96 in a link's header. */
	readonly size?: 76 | 96;
}

/**
 * Where the link's QR code will show, until the dynamic QR codes come (E3): a QR outline in grey,
 * marked "laster", that opens the link's QR kodea tab.
 */
export function QrSoonThumbnail({ code, name, size = 76 }: QrSoonThumbnailProps) {
	return (
		<a
			href={linkQrPagePath(code)}
			aria-label={m.dashboard_link_qr_thumbnail({ name })}
			className={`flex flex-none flex-col items-center justify-center gap-1 rounded-[16px] border-firm border-ink bg-surface-raised text-line-strong no-underline hover:text-violet focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet ${size === 96 ? "size-24" : "size-[76px]"}`}
		>
			<Icon name="qr-code" size={size === 96 ? 40 : 30} />
			<span aria-hidden="true" className="scale-90">
				<SoonTag />
			</span>
		</a>
	);
}
