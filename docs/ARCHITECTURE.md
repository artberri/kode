# Architecture

> Status: **proposed**. Decisions marked _(open)_ still need a decision record in [decisions/](decisions/README.md). [Where the code is today](#where-the-code-is-today) lists how far the current code and config are from it; check it again before building.

KODE runs on Cloudflare. The existing site is Next.js (React, TypeScript, Tailwind) deployed to Cloudflare Workers through OpenNext, with Bun for scripts. The MVP keeps that and adds storage, a fast redirect path and a stats pipeline.

## Where the code is today

Checked against `wrangler.jsonc`, `open-next.config.ts`, `next.config.ts` and `src/` on 2026-11-30. Only the QR code generator exists; everything in the diagram below is still to build.

- **One Worker.** `wrangler.jsonc` deploys a single Worker, `kode`, built by OpenNext from the Next.js app, on two custom domains, `kode.eus` and `app.kode.eus`. `next.config.ts` routes `app.kode.eus` by host to the internal `/dashboard` segment, which holds only a placeholder ([decision 0008](decisions/0008-app-subdomain-same-app.md)). `www.kode.eus` redirects through a zone rule ([DEPLOYMENT.md](DEPLOYMENT.md)). A second Worker, `kode-jobs` (`wrangler.jobs.jsonc`, entry `workers/jobs.ts`), runs the scheduled jobs on the same D1 and `LINKS` KV: daily at 03:00 UTC it deletes day-old email challenges and email requests, expired sessions, and the short links of accounts that no longer exist ([decision 0024](decisions/0024-jobs-worker.md), [decision 0031](decisions/0031-data-across-slices.md)). A third, `kode-redirect` (`wrangler.redirect.jsonc`, entry `workers/redirect.ts`), sits on the routes `kode.eus/k/*`, `/K/*`, `/q/*` and `/Q/*` and binds only the `LINKS` KV ([decision 0006](decisions/0006-redirect-worker.md)): it redirects an active link to its destination, sends a paused one to `kode.eus/esteka-etenda` and a blocked one to `kode.eus/esteka-blokeatuta`, and answers 404 with a small page of its own to any other path.
- **Bindings.** `wrangler.jsonc` binds `DB` (D1 `kode`), `LINKS` (KV `kode-links`) and `UPLOADS` (R2 `kode-uploads`), all in the EU jurisdiction, created by OpenTofu in `infra/` ([decision 0012](decisions/0012-opentofu-infrastructure.md)); the deploy job checks their ids against `tofu output`. D1 holds the accounts slice's tables (`accounts`, `sessions`, `email_challenges`) and the short-links slice's (`short_link_codes`, `short_links`), in `reylo/schema.sql`, each read by its slice's D1 repositories; `LINKS` holds the short links' redirect entries ([decision 0030](decisions/0030-short-link-codes.md)). `EMAIL` (`send_email`, only from `no-reply@kode.eus`) sends the sign-in emails through `CloudflareEmailSender`, on the sending domain in `infra/email.tf` ([decision 0009](decisions/0009-cloudflare-email-sending.md)), with the `APP_ORIGIN` var and the `CHALLENGE_SECRET` secret beside it; no Analytics Engine or Queues yet; the only cron trigger is the jobs Worker's. Add a binding in `wrangler.jsonc` and run `bun run cf-typegen` with no `.open-next/` on disk ([FOOTGUNS.md](FOOTGUNS.md)); read them through `getCloudflareContext()`. `bun run dev` and `bun run preview` bind local copies in `.wrangler/state`.
- **No incremental cache.** `open-next.config.ts` configures none and every page is prerendered. Caching bio pages at the edge and purging them on change needs a cache first: OpenNext's R2 incremental cache or the Workers Cache API. Leave `cacheComponents` off ([FOOTGUNS.md](FOOTGUNS.md)).
- **CSP.** `next.config.ts` allows `script-src 'self' 'unsafe-inline'` and only the site's own origin for everything else, with `img-src 'self' data: blob:`. [0002](decisions/0002-unsafe-inline-scripts.md) holds only while no page serves user content, so bio pages need a nonce-based CSP and a record that supersedes 0002 for them. Avatars must be served from `kode.eus` itself, not from an R2 public bucket on another host, or they need an exception to [0001](decisions/0001-self-host-everything.md). Update [SECURITY_HEADERS.md](SECURITY_HEADERS.md) with each change.
- **Routing.** Next.js 16 calls middleware `proxy.ts`, and OpenNext calls the Node.js proxy experimental on Cloudflare ([i18n research](research/i18n-library-after-spike.md)). The locale-routing spike used static rewrites instead ([paraglide-js-for-copy.md](research/paraglide-js-for-copy.md#spike-results-locale-routing)), and `app.kode.eus` is routed the same way, with host-matched rewrites to an internal `/dashboard` segment ([decision 0008](decisions/0008-app-subdomain-same-app.md)).
- **CPU budget.** The Workers free plan allows 10 ms of CPU per request ([0002](decisions/0002-unsafe-inline-scripts.md)). Server-rendered bio pages, the dashboard and the redirect path must fit it, or the plan changes.
- **Code layout.** Ports and adapters in vertical slices ([AGENTS.md](../AGENTS.md#architecture)): `src/qr-code/`, `src/accounts/` and `src/short-links/` exist; bio pages are the planned `bio-pages` slice. Slices react to each other through domain events in `src/shared/events/` ([decision 0021](decisions/0021-in-process-domain-events.md)). Code shared between them, such as the slug table, goes in `src/shared/`.

## Hosts

| Host           | Serves                                           | Cookies                   |
| -------------- | ------------------------------------------------ | ------------------------- |
| `kode.eus`     | site pages, bio pages, short links, QR redirects | none                      |
| `app.kode.eus` | dashboard, sign-in, settings, API (`/api`)       | session cookie, host-only |

Why the split: [decision 0004](decisions/0004-dashboard-on-subdomain.md).

## Components

```
                 visitor                                   user (logged in)
                    │                                            │
        ┌───────────┴────────────┐                               │
        ▼                        ▼                               ▼
 kode.eus/k/* , /q/*      kode.eus/* (site, bio pages)     app.kode.eus/*
 ┌──────────────────┐     ┌────────────────────────┐     ┌──────────────────────┐
 │ Redirect Worker  │     │ Next.js (OpenNext)     │     │ Next.js (OpenNext)   │
 │ - lookup in KV   │     │ - site pages (eu/es/en)│     │ - dashboard, API     │
 │ - 302 redirect   │     │ - bio pages (SSR,      │     │ - auth (email code)  │
 │ - write event    │     │   cached)              │     │ - writes D1, syncs KV│
 └───────┬──────────┘     └───────────┬────────────┘     └──────────┬───────────┘
         │                            │                             │
         ▼                            ▼                             ▼
   Analytics Engine  ◄──── bio page view events         D1 (accounts, short links,
   (raw events)                                          bio pages, stats totals)
         │                                                 KV (code → destination)
         └──── Jobs Worker: aggregate daily ──────────►   R2 (avatars, QR exports)
```

The jobs Worker (`kode-jobs`) runs every scheduled job, each a command of its slice, on cron triggers: today the daily clean-up of the accounts slice, later the stats roll-up ([decision 0024](decisions/0024-jobs-worker.md)).

### Redirect path

A small dedicated Worker bound to the `kode.eus/k/*` and `kode.eus/q/*` routes, in front of the app's Custom Domain: [decision 0006](decisions/0006-redirect-worker.md). Before any link exists, check that these routes win over the Custom Domain on `kode.eus`.

- It looks up the code in **KV** (`code → { destination, status, shortLinkId }`), returns a 302, and writes one event. Nothing else.
- It must keep working when the Next.js app or D1 are down, and stay very fast (target p95 < 50 ms).
- KV is written by the app whenever a link changes. D1 remains the source of truth.
- Paused or blocked links show a small KODE page instead of redirecting.
- Paths are lowercased before lookup (QR codes are encoded in uppercase, see [URLS.md](URLS.md)).

### Bio pages

- Rendered by Next.js on the server and cached at the edge; the cache is purged when the bio page changes.
- Very little client JavaScript. Themes are CSS, not components with logic.
- Each button is a short link internally. By default its link is the destination's real URL, and a small script counts the click with a background request as a `button` hit; an owner can switch the whole page to `/k/<code>` addresses, which count more clicks as `click` hits and send no background request ([decision 0037](decisions/0037-bio-page-button-clicks.md)).

### Data

Cloudflare **D1** (SQLite) for accounts, sessions, bio pages, short links, QR designs, abuse reports and stats totals, with its schema in `reylo/schema.sql` and typed SQL queries from Reylo ([decision 0028](decisions/0028-reylo-d1.md)): every table has a UUIDv7 `id`, `created_at` and `updated_at`, and rows that belong to another of the same slice are deleted with it. **No foreign key crosses slices:** another slice's rows keep the account's id with no foreign key, and the slice deletes them when it handles `account.deleted`, with a nightly reconciliation in the jobs Worker for what a failed handler left ([decision 0031](decisions/0031-data-across-slices.md)). **Tables arrive with the code that uses them:** each issue below adds its own table in its own migration, and none exists before. Main tables, roughly:

- `accounts` (email), `sessions` and `email_challenges`: #11, shaped by [decision 0018](decisions/0018-accounts-and-sign-in.md)
- `bio_pages` (account_id, username, display_name, bio, avatar_key, theme, published): #28
- `short_links` (account_id, code, destination, title, utm_*, status, bio_page_id, position): #17. A bio page button is a short link with `bio_page_id` set, and `position` is set exactly then; there is no `kind` column. Never `links`, which clashes with the Esteka content type ([GLOSSARY.md](GLOSSARY.md)).
- `qr_designs` (account_id, short_link_code, JSON design, design_version): #26. Belongs to the qr-code slice and is keyed by the link's code, which is never reused, with no foreign key to `short_links` ([decision 0035](decisions/0035-saved-qr-designs.md)).
- `abuse_reports`: #22
- `stats_hourly` (account_id, target, hour, hit kind, `hits`, breakdowns as JSON maps) and `stats_daily` (account_id, target, day, hit kind, `visitors`), each target a `short_link_id` or a `bio_page_id`, with no foreign key and a kind `all` row: #39, shaped by [decision 0013](decisions/0013-stats-totals-shape.md)

There is no `reserved_words` table: reserved words are computed in code from the slug table and fixed lists (#8, [URLS.md](URLS.md)).

**R2** for avatars. QR exports are made in the browser and never stored (decision 0035). **KV** for the redirect lookup only.

### Stats pipeline

Analytics Engine and a scheduled job: [decision 0007](decisions/0007-analytics-engine-stats.md).

1. The redirect Worker and bio pages write one event per hit to **Workers Analytics Engine**, with the fields [STATS_PRIVACY.md](STATS_PRIVACY.md) lists, including the daily visitor hash, indexed by the link's id. No IP, no full user agent, no cookie.
2. A **scheduled job** every 5 minutes recomputes the recent hours from Analytics Engine, read through the Analytics SQL binding, into the aggregates in D1, replacing rows rather than incrementing them. The daily job writes the salts for today and tomorrow to KV, each expiring at the end of its UTC day.
3. The dashboard reads only the aggregates in D1.

Analytics Engine keeps raw data for three months, which fits the privacy model: raw events disappear, totals stay for 25 months. Details in [STATS_PRIVACY.md](STATS_PRIVACY.md).

### Auth

- How accounts sign in: [decision 0018](decisions/0018-accounts-and-sign-in.md). Separate sign-up and sign-in forms that answer the same for every address; each request emails a 6-digit code, valid 15 minutes, used once and only in the browser that asked, stored as an HMAC in D1 ([decision 0025](decisions/0025-sign-in-by-code-only.md)).
- Emails go through Cloudflare Email Sending, with no tracking and message previews off ([decision 0009](decisions/0009-cloudflare-email-sending.md)).
- Session cookie only on `app.kode.eus` (`HttpOnly`, `Secure`, `SameSite=Lax`, host-only), lasting 14 days from its last use and 90 at most.
- `kode.eus` is the same site, so `SameSite=Lax` doesn't stop a form there from posting to `app.kode.eus`: every state-changing request checks its `Origin` ([decision 0008](decisions/0008-app-subdomain-same-app.md)).
- Bot protection on sign-up with Cloudflare Turnstile.

### Abuse protection

- Account required to create short links; rate limits per account and per IP on sign-up.
- Open-blocklists check on create and on edit ([0033](decisions/0033-open-blocklists.md)); periodic re-check of active links.
- `kode.eus/salatu` (report) page → `abuse_reports` → admin view, where a link or user can be disabled (KV updated at once).

## Open decisions (each gets a decision record)

1. ~~Redirect: dedicated Worker vs a Next.js route~~: a dedicated Worker, [decision 0006](decisions/0006-redirect-worker.md)
2. ~~How bio page buttons are counted~~: the destination's real URL and a background request, [decision 0037](decisions/0037-bio-page-button-clicks.md)
3. ~~D1 schema and migrations tool~~: Reylo, [decision 0028](decisions/0028-reylo-d1.md), which superseded 0011; the stats totals, [decision 0013](decisions/0013-stats-totals-shape.md)
4. ~~Stats: Analytics Engine + cron vs Queues + D1~~: Analytics Engine and a scheduled job, [decision 0007](decisions/0007-analytics-engine-stats.md)
5. ~~Email provider for sign-in emails~~: Cloudflare Email Sending, [decision 0009](decisions/0009-cloudflare-email-sending.md)
6. ~~Whether `app.kode.eus` is the same Next.js app (host-based routing) or a separate deployment~~: the same app, [decision 0008](decisions/0008-app-subdomain-same-app.md)
7. Where accounts and stats live in the code: slices of their own, or `src/shared/`. Accounts: a slice of their own, `src/accounts/`, [decision 0018](decisions/0018-accounts-and-sign-in.md); stats: a slice of their own, `src/stats/`, [decision 0037](decisions/0037-bio-page-button-clicks.md)
8. How bio pages, which serve user content, move to a nonce-based CSP (supersedes [0002](decisions/0002-unsafe-inline-scripts.md) for them)
