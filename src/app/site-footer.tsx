import { m } from "@/shared/i18n/paraglide/messages";

import { COLUMN } from "./column";

const SOURCE_URL = "https://github.com/artberri/kode";
const AUTHOR_URL = "https://albertovarela.net/";
/** Footer links: bold ink without an underline, violet on hover. */
const FOOTER_LINK = "font-bold text-ink no-underline hover:text-violet";

const LEGAL_PAGES = {
	terms: { path: "baldintzak", label: m.home_footer_terms_link },
	privacy: { path: "pribatutasuna", label: m.home_footer_privacy_link },
} as const;

function LegalLink({
	siteHome,
	page,
}: {
	readonly siteHome: string;
	readonly page: keyof typeof LEGAL_PAGES;
}) {
	const { path, label } = LEGAL_PAGES[page];
	return (
		<a href={`${siteHome}${path}`} className={FOOTER_LINK}>
			{label()}
		</a>
	);
}

/**
 * The wordmark with its tagline, and the legal pages' column, above the bottom line. The artboard
 * has four columns, with the product and help columns before the legal one; those wait for their
 * pages, so the legal column already sits in the last.
 */
function FooterColumns({ siteHome }: { readonly siteHome: string }) {
	return (
		<div className="grid gap-space-6 border-t-firm border-ink pt-space-7 pb-space-6 sm:grid-cols-4">
			<div className="flex flex-col gap-space-2">
				<span className="font-display text-[22px] leading-none font-extrabold tracking-[-0.03em] text-ink">
					KODE<span className="text-[0.62em] text-violet">.eus</span>
				</span>
				<p className="m-0 text-small text-ink-muted">{m.home_footer_tagline()}</p>
			</div>
			<nav
				aria-label={m.home_footer_legal_title()}
				className="flex flex-col gap-space-2 text-body sm:col-start-4"
			>
				<p className="m-0 text-eyebrow text-ink-muted uppercase">
					{m.home_footer_legal_title()}
				</p>
				<LegalLink siteHome={siteHome} page="privacy" />
				<LegalLink siteHome={siteHome} page="terms" />
			</nav>
		</div>
	);
}

interface SiteFooterProps {
	/**
	 * The site's home page, ending in a slash, which the legal links start from: "/" on the site,
	 * the site's full address on the app host (`siteHomeFor`), where a bare path is the dashboard's.
	 */
	readonly siteHome?: string;
}

/** The footer every site page ends with: the legal pages, the free-software line and the author line. */
export function SiteFooter({ siteHome = "/" }: SiteFooterProps) {
	return (
		<footer className={COLUMN}>
			<FooterColumns siteHome={siteHome} />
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
