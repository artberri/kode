// The slug table: each page of KODE's own website and its path segment in every language
// (docs/URLS.md). It drives the routes, the language switcher, sitemap.xml, the hreflang tags and the
// reserved words. Basque is at the root; the other languages are under their code (`/es/precios`).

export const SITE_LANGUAGES = ["eu", "es", "en"] as const;

export type SiteLanguage = (typeof SITE_LANGUAGES)[number];

export const pages = [
	{ id: "home", eu: "", es: "", en: "" },
	{ id: "pricing", eu: "prezioak", es: "precios", en: "pricing" },
	{ id: "features", eu: "ezaugarriak", es: "caracteristicas", en: "features" },
	{ id: "how-to", eu: "nola-erabili", es: "como-funciona", en: "how-it-works" },
	{ id: "examples", eu: "adibideak", es: "ejemplos", en: "examples" },
	// The audience pages' Basque slug is a working name: the alternates are reserved, not served.
	{
		id: "for",
		eu: "norentzat",
		es: "para",
		en: "for",
		alternates: ["zuretzat", "erabilerak"],
	},
	{ id: "qr", eu: "qr-sortzailea", es: "generador-qr", en: "qr-generator" },
	{ id: "help", eu: "laguntza", es: "ayuda", en: "help" },
	{ id: "privacy", eu: "pribatutasuna", es: "privacidad", en: "privacy" },
	{ id: "terms", eu: "baldintzak", es: "condiciones", en: "terms" },
	{ id: "report", eu: "salatu", es: "denunciar", en: "report" },
	// Where a paused short link sends its visitor (docs/decisions/0006-redirect-worker.md).
	{ id: "paused-link", eu: "esteka-etenda", es: "enlace-pausado", en: "paused-link" },
	// Where a blocked short link sends its visitor (plan short-links/09).
	{ id: "blocked-link", eu: "esteka-blokeatuta", es: "enlace-bloqueado", en: "blocked-link" },
] as const;

export type SitePage = (typeof pages)[number];

/** A page's slugs in every language, then the alternates it reserves but doesn't serve. */
export function slugsOf(page: SitePage): readonly string[] {
	const served: string[] = SITE_LANGUAGES.map((language) => page[language]);
	return "alternates" in page ? served.concat(page.alternates) : served;
}
