// The site's pages the short-links slice owns (docs/URLS.md): paths on kode.eus.

/** Reporting a short link; the paused and blocked pages link to it with `?k=<code>`. */
export const REPORT_PAGE = "/salatu";
/** The query parameter that prefills the form with a code. */
export const REPORT_CODE_PARAM = "k";

/** Where the redirect Worker sends a paused link's visitor, with its code in `?k=`. */
export const PAUSED_LINK_PAGE = "/esteka-etenda";
/** The query parameter that names the paused link's code. */
export const PAUSED_LINK_CODE_PARAM = "k";
