<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: E0 · Foundations

## Description

Lay the ground the MVP builds on: host-based routing for `kode.eus` and `app.kode.eus`, Cloudflare resources managed as code with OpenTofu, the D1 migrations pipeline with Drizzle, the database conventions and test helper every later table uses, and the slug table with its reserved words. No product feature ships here; each later epic brings its own tables, pages and queries on top.

## Sources

- Epic: #1 — E0 · Foundations (milestone MVP). Its decision-record issues #2–#5 are closed (records 0006–0009).
- #9 — Host-based routing for `kode.eus` vs `app.kode.eus` (scope narrowed to the host split during planning)
- #6 — Set up D1, KV and R2 bindings, local dev and migrations (rewritten during planning: OpenTofu, zone import, Drizzle)
- #7 — D1 schema conventions, test helper and stats shape (renamed and rescoped during planning: tables arrive with the code that uses them)
- #8 — Slug table config + reserved-word generator (the deploy-time collision check moved to #28)
- [docs/MVP.md](../../../docs/MVP.md), [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [docs/URLS.md](../../../docs/URLS.md), [docs/STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md), [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md)
- Decisions [0006](../../../docs/decisions/0006-redirect-worker.md), [0007](../../../docs/decisions/0007-analytics-engine-stats.md), [0008](../../../docs/decisions/0008-app-subdomain-same-app.md)

## Decisions taken while planning

1. **Migrations and queries: Drizzle.** drizzle-kit generates SQL migrations from a TypeScript schema in `src/shared/db/schema/`; queries use `drizzle-orm/d1` inside each slice's adapters.
2. **Applying migrations: Drizzle only.** `migrate()` from `drizzle-orm/d1/migrator` applies them to the local D1 (through Wrangler's `getPlatformProxy()`) and in tests; `drizzle-kit migrate` with the `d1-http` driver applies them to the remote D1 in the deploy job. Wrangler's `d1 migrations` commands are never used on this database.
3. **Tests against D1:** `getPlatformProxy()` in the existing Node Vitest project, not `@cloudflare/vitest-pool-workers`.
4. **Tables arrive with the code that uses them.** #7 ships conventions, the test helper and the stats shape, not tables: accounts, sessions and sign-in tokens come with #11, `bio_pages` with #28, `short_links` with #17, `qr_designs` with #26, `abuse_reports` with #22, stats with #39.
5. **Stats shape:** one row per target, hour and hit kind (`click` / `qr` / `view`) with `hits` and the breakdowns as JSON maps; one row per target, day and hit kind with unique visitors. Targets are `short_link_id` or `bio_page_id`, exactly one set. The live view's finer buckets are #40's. Small numbers are hidden on read.
6. **Names:** the table for short links is `short_links` (`ShortLink`), not `links`, which clashes with the link content type; no `kind` column (a short link is a bio page button when `bio_page_id` is set, and `position` is set exactly then).
7. **Reserved words** are computed in code from the slug table and fixed lists; no `reserved_words` table. The deploy-time check against existing usernames moves to #28.
8. **#9 scope:** the host split only; the other steps of the URL resolution order belong to #18, #34, #8, #44, #29.
9. **Host smoke test** (`scripts/check-hosts.sh`) runs in CI's QA job on every push and pull request; the QA job builds the Worker every time.
10. **Infrastructure as code: OpenTofu** (not Terraform), state in an R2 bucket `kode-tofu-state` (EU) through the S3 backend, encrypted with OpenTofu's state encryption; the bucket is created once by hand. It manages D1 `kode` (EU), KV `kode-links`, R2 `kode-uploads` (EU), and the existing zone setup (imported). Wrangler keeps the Worker, its routes and custom domains. The CI token stays manual.
11. **Bindings:** `DB` (D1), `LINKS` (KV), `UPLOADS` (R2). The salts namespace waits for #39.
12. **Deploy job order:** `tofu apply`, then migrations, then the Worker deploy. Every migration works with the code already running. D1, KV and R2 have `prevent_destroy`.
13. **Terms:** Dashboard is _Arbela_ (and `arbela` is reserved), Reserved word is _Hitz erreserbatua_, Short link is _Esteka laburdura_ / _Laburdura_ and the URL shortener _Esteka laburtzailea_. Site page and slug have no Basque name: the site never shows them. Basque names are asked for only for concepts people see.

## Execution order

1. Host routing (#9) — no dependencies; proves decision 0008's host rewrites on `workerd` and the real zone first.
2. OpenTofu, Cloudflare resources and the Drizzle pipeline (#6) — no dependencies.
3. Database conventions, test helper and stats shape (#7) — needs 2.
4. Slug table and reserved words (#8) — no dependencies.
