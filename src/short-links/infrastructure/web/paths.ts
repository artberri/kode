// The pages the short-links slice owns (docs/URLS.md): paths on kode.eus, then on app.kode.eus.

/** Reporting a short link; the paused and blocked pages link to it with `?k=<code>`. */
export const REPORT_PAGE = "/salatu";
/** The query parameter that prefills the form with a code. */
export const REPORT_CODE_PARAM = "k";

/** Where the redirect Worker sends a paused link's visitor, with its code in `?k=`. */
export const PAUSED_LINK_PAGE = "/esteka-etenda";
/** The query parameter that names the paused link's code. */
export const PAUSED_LINK_CODE_PARAM = "k";

/** Where the redirect Worker sends a blocked link's visitor, with its code in `?k=`. */
export const BLOCKED_LINK_PAGE = "/esteka-blokeatuta";
/** The query parameter that names the blocked link's code. */
export const BLOCKED_LINK_CODE_PARAM = "k";

/** How the dashboard writes a short link's address, which leads to the link's destination. */
export const SHORT_LINK_PREFIX = "kode.eus/k/";

/** The short link's address as people copy and share it. */
export function shortLinkUrl(code: string): string {
	return `https://${SHORT_LINK_PREFIX}${code}`;
}

/** The dashboard's list of the account's short links, on the app host. */
export const LINKS_PAGE = "/laburdurak";
/** The list's query parameter that says a link was just deleted. */
export const DELETED_LINK_PARAM = "ezabatuta";
/** The list's query parameter that holds the search. */
export const SEARCH_PARAM = "q";
/** The list's query parameter that holds the cursor to the next page. */
export const NEXT_PAGE_PARAM = "ondoren";

/** What a link's page announces, by the query parameter that asks for it. */
export const LINK_PAGE_NOTICES = { created: "sortuta", saved: "gordeta" } as const;
export type LinkPageNotice = keyof typeof LINK_PAGE_NOTICES;

/**
 * A link's page in the dashboard, with its Laburdura tab: the code as the address names it, and
 * what the page should announce, if anything.
 */
export function linkPagePath(code: string, notice?: LinkPageNotice): string {
	const path = `${LINKS_PAGE}/${encodeURIComponent(code)}`;
	return notice === undefined ? path : `${path}?${LINK_PAGE_NOTICES[notice]}=1`;
}

/** A link's QR kodea tab. */
export function linkQrPagePath(code: string): string {
	return `${linkPagePath(code)}/qr`;
}

/** A link's Estatistikak tab. */
export function linkStatsPagePath(code: string): string {
	return `${linkPagePath(code)}/estatistikak`;
}

/** The page that confirms deleting a link. */
export function deleteLinkPagePath(code: string): string {
	return `${linkPagePath(code)}/ezabatu`;
}

/** The full form, for a link with a code of the person's choosing. */
export const NEW_LINK_PAGE = `${LINKS_PAGE}/berria`;
