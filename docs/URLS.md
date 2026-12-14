# URLs

Bio pages get the root, short links get a prefix, the dashboard gets its own host, and site pages use reserved words with translated slugs. Reasons: [decision 0003](decisions/0003-url-structure.md).

## Map

```
PUBLIC SITE (Basque at the root, other languages under a prefix)
kode.eus/                          /es/                       /en/
kode.eus/prezioak                  /es/precios                /en/pricing
kode.eus/ezaugarriak               /es/caracteristicas        /en/features
kode.eus/nola-erabili              /es/como-funciona          /en/how-it-works
kode.eus/adibideak                 /es/ejemplos               /en/examples
kode.eus/adibideak/dj-kairo        /es/ejemplos/dj-kairo      /en/examples/dj-kairo
kode.eus/norentzat/musikariak      /es/para/musicos           /en/for/musicians
kode.eus/qr-sortzailea             /es/generador-qr           /en/qr-generator
kode.eus/laguntza                  /es/ayuda                  /en/help
kode.eus/pribatutasuna             /es/privacidad             /en/privacy
kode.eus/baldintzak                /es/condiciones            /en/terms
kode.eus/salatu                    /es/denunciar              /en/report

USER CONTENT (one address, any language)
kode.eus/izena                     bio page
kode.eus/@izena                    → 301 to kode.eus/izena
kode.eus/izena/es                  bio page, Spanish version (later)
kode.eus/izena/udaberria           custom short link tied to the user (later)
kode.eus/k/abc234                  short link (click)
kode.eus/q/abc234                  same link, reached through a QR code

APP (not indexed, language from user settings, no URL prefix)
app.kode.eus/…
app.kode.eus/api/…
```

`/norentzat/` is the working name for audience pages (like link.bio's `/for/`). Alternatives under consideration: `/zuretzat/`, `/erabilerak/`. Reserve all of them.

## Resolving a path on `kode.eus`

1. `/k/<code>` or `/q/<code>` → redirect Worker (lowercase the code first)
2. `/@<name>` → 301 to `/<name>`
3. First segment is `es` or `en` (later `fr`) → site page in that language, from the slug table; unknown slug → 404
4. First segment is in the Basque slug table → site page
5. First segment is a system path (`robots.txt`, `sitemap.xml`, `favicon.ico`, `.well-known`, `_next`, static assets) → served as is
6. Otherwise → bio page lookup by username; not found or unpublished → 404

## Usernames

- Characters: `a-z`, `0-9`, `-`, stored lowercase; input is lowercased and trimmed
- Length: 3–30 characters. All 1–2 character names are banned (keeps `es`, `en`, `fr`, `k`, `q` and future prefixes free)
- No hyphen at the start or end, no double hyphen
- Not in the reserved list
- A username freed by account deletion is blocked for 6 months, to prevent impersonation

## Reserved words

The reserved list is **generated, not hand-kept**: `isReservedWord` in [src/shared/routing/reserved-words.ts](../src/shared/routing/reserved-words.ts) computes it from the slug table and these fixed lists, ignoring case and surrounding spaces:

- every slug in the slug table, in every language, and the alternates it reserves without serving them
- language codes: `eu es en fr`
- system paths and prefixes: `k q p s u api app admin www static assets img media _next auth login logout sartu irten kontua account settings ezarpenak dashboard panela arbela stats estatistikak pro help`
- top-level names in `public/` and route folders in `src/app/`: today `fonts` and `dashboard`. A new one must be added to the list; `reserved-words.integration.test.ts` fails until it is. A route group `(x)` adds no segment, so the folders inside it count as top-level. Names a username can't take are exempt: private folders `_x`, dynamic segments `[x]`, slots `@x` and names with a dot
- KODE itself: `kode kodeeus`
- reserved for later: `blog berriak api-docs status egoera mcp`

Names of other people, brands and organisations are not reserved. Impersonation is handled by the terms instead: a bio page that poses as someone, or as an entity its owner doesn't control, can be renamed and its account banned. Reports come in through `/salatu`, and the admin view can rename a bio page.

A deploy will stop if a new reserved word collides with an existing username, so a new site page can never take over a bio page. That check comes with the usernames (#28).

## Slug table

One config file, [src/shared/routing/pages.ts](../src/shared/routing/pages.ts), maps each site page to its slug in every language. It drives the routes, the language switcher, `sitemap.xml`, `hreflang` tags and the reserved list. No two pages share a slug in a language, and every slug but the home page's uses only `a-z`, `0-9` and single inner hyphens (`pages.test.ts`). Its shape:

```ts
export const pages = [
	{ id: "home", eu: "", es: "", en: "" },
	{ id: "pricing", eu: "prezioak", es: "precios", en: "pricing" },
	{ id: "features", eu: "ezaugarriak", es: "caracteristicas", en: "features" },
	{ id: "how-to", eu: "nola-erabili", es: "como-funciona", en: "how-it-works" },
	{ id: "examples", eu: "adibideak", es: "ejemplos", en: "examples" },
	{ id: "for", eu: "norentzat", es: "para", en: "for", alternates: ["zuretzat", "erabilerak"] },
	{ id: "qr", eu: "qr-sortzailea", es: "generador-qr", en: "qr-generator" },
	{ id: "help", eu: "laguntza", es: "ayuda", en: "help" },
	{ id: "privacy", eu: "pribatutasuna", es: "privacidad", en: "privacy" },
	{ id: "terms", eu: "baldintzak", es: "condiciones", en: "terms" },
	{ id: "report", eu: "salatu", es: "denunciar", en: "report" },
] as const;
```

## Languages

The locale-routing spike in [paraglide-js-for-copy.md](research/paraglide-js-for-copy.md#spike-results-locale-routing) recommends static rewrites in `next.config.ts` over a proxy. Its rewrite sends every unprefixed path to `/eu/…`, so it has to be adapted to the resolution order above, where an unknown first segment is a bio page, not a Basque site page.

- Basque is the default, at the root, with no prefix, and is `x-default` in `hreflang`.
- Every site page lists its alternates with `<link rel="alternate" hreflang="…">`.
- **Never redirect automatically by browser language.** Show a small banner instead ("¿Ver en castellano?") and remember the choice for that visitor (local storage, not a cookie).
- Bio page translations live at `/izena/<lang>`, not `/<lang>/izena`, so bio pages never mix with site pages.

## Short link codes

- Alphabet: lowercase letters and digits without lookalikes: `23456789abcdefghjkmnpqrstuvwxyz` (31 characters)
- Length: 6 → about 887 million codes; generate randomly, retry on collision
- Case-insensitive: the redirect lowercases the path
- Chosen codes: the owner may pick their own instead. It is trimmed and lowercased, 4 to 30 characters from `a-z`, `0-9` and `-`, with no hyphen first, last or next to another (the same character rules as usernames)
- Reserved codes (`kode`, `kodeeus`, `admin`, `api`, `app`, `www`, `salatu`, `laguntza`, `help`, `login`, `sartu`, `esteka-etenda`, `esteka-blokeatuta`, and `berria`, the dashboard's new-link form at `/laburdurak/berria`) cannot be chosen; the list is `RESERVED_CODES`, separate from the usernames' reserved words
- A code is fixed for good and never reused, even after its link is deleted
- Rules live in `src/short-links/domain/short-link-code.ts`

## QR codes and the uppercase trick

QR codes have a compact alphanumeric mode covering only `0-9 A-Z space $ % * + - . / :`. Since domains and codes are case-insensitive, dynamic QR codes encode:

```
HTTPS://KODE.EUS/Q/ABC234
```

That produces a noticeably less dense code than the lowercase URL, which scans better when it's small or printed inside a frame. Using `/q/` instead of `?src=qr` keeps the URL inside the alphanumeric set and separates scans from clicks.
