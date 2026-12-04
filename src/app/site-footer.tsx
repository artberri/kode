import { m } from "@/shared/i18n/paraglide/messages";

import { COLUMN } from "./column";

const SOURCE_URL = "https://github.com/artberri/kode";
const AUTHOR_URL = "https://albertovarela.net/";
/** Footer links: bold ink without an underline, violet on hover. */
const FOOTER_LINK = "font-bold text-ink no-underline hover:text-violet";

/** The footer every page ends with: the free-software line and the author line. */
export function SiteFooter() {
	return (
		<footer className={COLUMN}>
			<div className="flex flex-wrap justify-between gap-space-3 border-t-soft border-line py-space-6 text-small text-ink-muted">
				<p className="m-0">
					<a href={SOURCE_URL} className={FOOTER_LINK}>
						{m.home_footer_free_software_link()}
					</a>{" "}
					{m.home_footer_free_software_rest()}
				</p>
				<p className="m-0">
					{/* The ergative -k stays outside the link, which names the person. */}
					<a href={AUTHOR_URL} className={FOOTER_LINK}>
						{m.home_footer_author_link()}
					</a>
					{m.home_footer_author_rest()}
				</p>
			</div>
		</footer>
	);
}
