# MVP

The MVP proves one thing: **social media managers will use KODE every week** to manage links, QR codes and bio pages for the accounts they run.

Related: [ROADMAP.md](ROADMAP.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [URLS.md](URLS.md) · [STATS_PRIVACY.md](STATS_PRIVACY.md)

## In scope

### Accounts

- Sign up and sign in with a code sent by email (no passwords)
- Bot protection on sign-up
- Account settings, data export and account deletion (GDPR)
- One account = up to 3 bio pages, each at its own `kode.eus/<name>`, and its links. No workspaces yet.

### Short links

- Create, edit destination, pause and delete
- Random codes: 6 characters, lowercase, no lookalike characters, or an optional code the owner chooses (4 to 30 characters), never reused (see [URLS.md](URLS.md))
- Optional title and UTM fields (source, medium, campaign)
- Destination checked on create and edit against open blocklists, downloaded each night and compared on our own servers, and against simple rules (no IP addresses, no other shorteners)
- Public "report this link" page
- Rate limits per account

### Dynamic QR codes

- Every short link can have a QR code, made with the existing QR designer (frames, shapes, colours)
- The QR code encodes `HTTPS://KODE.EUS/Q/<CODE>` (uppercase, for a less dense code), so scans and clicks are counted separately
- The design is saved with the link; download as PNG, SVG or WebP
- The anonymous QR generator at `kode.eus/` keeps working exactly as today

### Bio pages

- An account can have several bio pages, each with its own username → `kode.eus/izena` (rules in [URLS.md](URLS.md))
- Avatar, display name, short bio
- Buttons (title + URL), reorderable; each button is a short link behind the scenes
- Social icons row (Instagram, TikTok, YouTube, X, Bluesky, Mastodon, Spotify, WhatsApp, email, website)
- 4–6 themes: no custom page builder
- Publish / unpublish
- Fast server-rendered page with good link previews (Open Graph tags) for WhatsApp and Instagram
- Downloadable QR code for the bio page
- `kode.eus/@izena` redirects to `kode.eus/izena`
- Small "KODE" footer on every page

### Stats

- Per link and per bio page button: clicks and unique visitors per day over time, QR scans vs clicks, country and region, language, device type, browser and OS, in-app browser (Instagram, TikTok…), referrer and campaign (`utm_*`)
- Hour of day and day of week, to find the best time to post
- Per bio page: page views, unique visitors, click-through and top buttons
- A live view of the last 30 minutes
- No cookies on public pages, no identifier that lasts beyond a day; details in [STATS_PRIVACY.md](STATS_PRIVACY.md)
- Bots filtered out
- 25 months of history

### Site

- Home at `kode.eus/`, led by bio pages and short links, with a section that links to the free QR generator
- The QR generator moves, unchanged, to `kode.eus/qr-sortzailea`
- Features (`/ezaugarriak`), how to use it (`/nola-erabili`, with the common questions) and examples (`/adibideak`, a static page of mock bio pages, one per theme)
- Header: features, how to use it, examples, QR generator, "Hasi saioa" and "Eskuratu zure esteka"
- Legal pages: privacy, terms, abuse policy. The terms say that a bio page impersonating a person or an entity its owner doesn't control can be renamed, and its account banned
- Site content in Basque; the routing and the slug table already support `/es/` and `/en/` (see [URLS.md](URLS.md))
- `sitemap.xml` and `hreflang` tags generated from the slug table

### Operations

- Admin view to disable a link or a user, and to rename a bio page
- Error monitoring and alerts on the redirect path
- Database backups

## Out of scope (later phases)

Workspaces and teams, client reports, billing and paid plans, scheduled or expiring links, custom short links (`/izena/slug`), bio page translations (`/izena/es`), custom domains, posters, page blocks (email, bookings, payments), audience SEO pages (`/norentzat/…`), live demo bio pages (`/adibideak/…`), help (`/laguntza`), pricing (`/prezioak`), the MCP server (`/mcp`), Spanish and English site content.

## Done when

- [ ] A new user can sign up, claim a username, publish a themed bio page with buttons and create a short link with a QR code, in under 5 minutes
- [ ] Redirects respond in under 50 ms at the edge (p95) and keep working if the app is down
- [ ] Stats show up within a few minutes of a click
- [ ] No cookies are set on `kode.eus` public pages
- [ ] Malicious destinations are blocked on create, and abuse reports reach the admin view
- [ ] About 10 social media managers are in the closed beta
