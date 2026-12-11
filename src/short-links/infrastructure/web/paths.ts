// The pages the short-links slice owns (docs/URLS.md): paths on kode.eus, then on app.kode.eus.

/** Reporting a short link; the paused and blocked pages link to it with `?k=<code>`. */
export const REPORT_PAGE = "/salatu";
/** The query parameter that prefills the form with a code. */
export const REPORT_CODE_PARAM = "k";

/** Where the redirect Worker sends a paused link's visitor, with its code in `?k=`. */
export const PAUSED_LINK_PAGE = "/esteka-etenda";
/** The query parameter that names the paused link's code. */
export const PAUSED_LINK_CODE_PARAM = "k";

/** How the dashboard writes a short link's address, which leads to the link's destination. */
export const SHORT_LINK_PREFIX = "kode.eus/k/";

/** The short link's address as people copy and share it. */
export function shortLinkUrl(code: string): string {
	return `https://${SHORT_LINK_PREFIX}${code}`;
}

/** The dashboard's list of the account's short links, on the app host. */
export const LINKS_PAGE = "/laburdurak";
/** The list's query parameter that names a link just created, which the list then announces. */
export const CREATED_LINK_PARAM = "sortuta";
/** The list's query parameter that holds the search. */
export const SEARCH_PARAM = "q";
/** The list's query parameter that holds the cursor to the next page. */
export const NEXT_PAGE_PARAM = "ondoren";
