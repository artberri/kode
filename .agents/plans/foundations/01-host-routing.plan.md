<!-- Board: ./board.md -->

# Plan: Host routing

**Issue:** #9 (epic #1)

## Goal

Serve `app.kode.eus` from the same Next.js app as `kode.eus`, routed by host in `next.config.ts` as decision 0008 sets, with a placeholder dashboard, its own headers, and a smoke test on the real Worker that runs in CI. 0008 holds only if host rewrites behave on `workerd` as under `next dev`, so this plan proves that before anything builds on the dashboard.

## Behaviour

- **B1.** Any path on the app host (`app.kode.eus`; `app.localhost` under `next dev`) is served from the internal `/dashboard` segment: `/` shows the placeholder dashboard, an unknown path answers 404. — _proved by:_ `src/shared/routing/host-routing.test.ts` ("the dashboard rewrite"); `scripts/check-hosts.sh` (`check_app_host`)
- **B2.** On the site host, `/dashboard` and `/dashboard/<path>` answer a permanent redirect to the same path on the app host (`/dashboard/x?y=1` → `https://app.kode.eus/x?y=1`). Paths that only start with the word, such as `/dashboardx` and `/dashboard-foo`, are not redirected. — _proved by:_ `src/shared/routing/host-routing.test.ts` ("the dashboard redirect"); `scripts/check-hosts.sh` (`check_site_host`)
- **B3.** Pages on the app host carry the dashboard's Content Security Policy, `Cache-Control: private, no-store` and `X-Robots-Tag: noindex`; they never carry the site's CSP. Build assets and `public/` files keep their normal caching on the app host. — _proved by:_ `src/shared/routing/host-routing.test.ts` ("the headers"); `scripts/check-hosts.sh` (`check_app_host`, `check_assets`)
- **B4.** Responses on the site host carry the site's headers as today and none of B3's. — _proved by:_ `src/shared/routing/host-routing.test.ts` ("give site pages the site's policy and none of the dashboard's"); `scripts/check-hosts.sh` (`check_site_host`)
- **B5.** Build assets (`/_next/…`) and `public/` files (`/favicon.ico`, `/icon.svg`, `/manifest.webmanifest`, `/fonts/…`) load on both hosts, under `bun run dev` and `bun run preview`. — _proved by:_ `src/shared/routing/host-routing.test.ts` ("leaves %s on the app host to the build assets and public files"); `scripts/check-hosts.sh` (`check_assets`); manual check under `bun run dev`
- **B6.** Requests that alternate hosts, in either order (app → site → app, site → app → site), each get their own host's rewrites, redirects, headers and page metadata: nothing one host answers leaks into the next request on the other. — _proved by:_ `scripts/check-hosts.sh` (app → site → app → site)
- **B7.** The placeholder dashboard is in Basque, titled with _Arbela_, and asks not to be indexed (`noindex` in its metadata as well as the header). — _proved by:_ `src/app/dashboard/page.test.tsx` ("the placeholder dashboard")
- **B8.** `https://app.kode.eus/` answers the placeholder on the real zone, and `https://kode.eus/` keeps serving the QR generator. — _proved by:_ manual check after the deploy on 2026-11-30: `https://app.kode.eus/` answers `200` with the placeholder (`<title>Arbela · KODE`, robots `noindex`), and `https://kode.eus/` answers `200` with the site's headers.
- **B9.** No response on either host sets a cookie: pages, redirects, 404s and assets. — _proved by:_ `scripts/check-hosts.sh` (every `request`); manual check after the deploy on 2026-11-30: no `Set-Cookie` on `https://app.kode.eus/`, `https://kode.eus/` or the `308` from `https://kode.eus/dashboard`

## Context

### Sources

- [brief.md](brief.md): decisions 8 and 9 (scope, smoke test in CI).
- [decision 0008](../../../docs/decisions/0008-app-subdomain-same-app.md): one app, `beforeFiles` rewrite by host, redirect from `kode.eus/dashboard`, headers per host, host constant (`app.localhost` in development), no `proxy.ts`.
- [decision 0004](../../../docs/decisions/0004-dashboard-on-subdomain.md): why the dashboard has its own host.
- Next.js docs in `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/`: `rewrites.md`, `redirects.md`, `headers.md` (each documents `has` and `missing` with `type: 'host'`).
- [FOOTGUNS.md](../../../docs/FOOTGUNS.md): a catch-all `beforeFiles` rewrite swallows `public/` files under `next dev` only.

### Key files

| Area                     | Files                                                                                                                                                                                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routing and headers      | [next.config.ts](../../../next.config.ts)                                                                                                                                                                                                                       |
| Root layout and metadata | [src/app/layout.tsx](../../../src/app/layout.tsx); the home page's test [src/app/page.test.tsx](../../../src/app/page.test.tsx) is the pattern for the dashboard's                                                                                              |
| Worker config            | [wrangler.jsonc](../../../wrangler.jsonc)                                                                                                                                                                                                                       |
| Scripts and CI           | [package.json](../../../package.json), [.github/workflows/ci.yml](../../../.github/workflows/ci.yml)                                                                                                                                                            |
| Docs                     | [AGENTS.md](../../../AGENTS.md) (Copy prefixes, Worktrees), [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md), [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) ("Where the code is today") |
| Copy                     | [messages/eu.json](../../../messages/eu.json)                                                                                                                                                                                                                   |

### Terms

- **Dashboard** (new): the logged-in part of KODE, served on `app.kode.eus`, where a user manages their links, bio page and stats. Code: the `src/app/dashboard/` segment and the app host constant. Basque: _Arbela_ (confirm when the phase writes it). Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **Hosts:** `kode.eus` serves the site; `app.kode.eus` serves the dashboard. One constant names the app host: `app.kode.eus` in production builds (including `bun run preview`), `app.localhost` under `next dev`.
- **Routes:** internal segment `src/app/dashboard/`, reachable only through the app host; `kode.eus/dashboard/…` redirects.
- **Headers:** two `headers()` entries matched by host. The app entry covers the same paths as the rewrite (not `_next` or `public/` files). The dashboard CSP starts with the same directives as the site's, as its own constant, so later dashboard needs don't loosen the site.
- **Cloudflare:** `app.kode.eus` as a second Custom Domain in `wrangler.jsonc` `routes`. Its DNS record belongs to Wrangler, never to OpenTofu (plan 02).
- **Copy:** a new key prefix, `dashboard_…`, added to the list in `AGENTS.md`.
- **Test suites:** unit tests for the host routing tables, a component test for the placeholder, and `scripts/check-hosts.sh` against the built Worker, run in CI's QA job.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                 | Source        | Affects | Status                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Does a `host` match compare the hostname without the port under `next dev` (`app.localhost:3000`)?                                                                                                                                                                                                               | Next.js docs  | Phase 1 | Resolved: Next.js strips the port and lowercases the host before comparing (`node_modules/next/dist/shared/lib/router/utils/prepare-destination.js`, `case 'host'`), so `app.localhost` matches `app.localhost:3000` |
| 2   | The app host's catch-all must run in `beforeFiles` (in `afterFiles`, `/` would match the site's home page first), and `beforeFiles` swallows `public/` files under `next dev` (FOOTGUNS). Exclude `_next` and the public files in the pattern, or by a list derived from `public/`; prove B5 on dev and preview. | FOOTGUNS.md   | Phase 1 | Resolved: the rewrite's pattern skips `_next`, `__nextjs*` and every top-level entry of `public/`, read by `next.config.ts` when it loads; B5 holds on dev and preview                                               |
| 3   | Does `wrangler dev` (behind `opennextjs-cloudflare preview`) pass the request's `Host` through to Next.js, so `curl --resolve app.kode.eus:8787:127.0.0.1` exercises the app host? If not, find what does before writing the script.                                                                             | 0008          | Phase 1 | Resolved: not by default, since Wrangler rewrites `request.url` and `Host` to the first route's host (`kode.eus`); with `--infer-origin-from-routes=false` the request's own host reaches Next.js                    |
| 4   | Building the Worker on every QA run adds minutes to every push and makes every deploy wait for it. Accepted.                                                                                                                                                                                                     | brief         | Phase 1 | Resolved                                                                                                                                                                                                             |
| 5   | Deploying the second Custom Domain creates the `app.kode.eus` DNS record and certificate from CI; HSTS has subdomains off, so nothing else changes.                                                                                                                                                              | DEPLOYMENT.md | Phase 2 | Resolved: accepted; the zone had no `app` record to conflict with, and Universal SSL already covers `app.kode.eus`                                                                                                   |
| 6   | Phase 1 deploys the redirect from `kode.eus/dashboard` before phase 2 creates `app.kode.eus`, so for a while it points at a host that doesn't resolve. Nothing links to `/dashboard`.                                                                                                                            | audit         | Phase 1 | Resolved: accepted                                                                                                                                                                                                   |

## Phase 1: Route the app host to a placeholder dashboard, proved on the Worker ✅

> Skills: none

**Description:** Adds the host constant, the rewrite, the redirect and per-host headers in `next.config.ts`, a placeholder dashboard page, and the smoke test that proves them on the built Worker in CI. It ships alone: without the Custom Domain, production never sees the app host, and `app.localhost` works under `bun run dev`.

**Outside-in TDD checklist:**

- [x] Smoke test (B1–B6, B9): `scripts/check-hosts.sh` builds the Worker once, starts its preview, requests both hosts in both orders with `curl --resolve`, and fails on any mismatch in status, `Location`, headers, the page's `<title>` and robots meta, or any `Set-Cookie`
- [x] Unit test (B1, B2, B3, B4, B5): the host routing tables (rewrites, redirects, headers) built from the host constant, in a module `next.config.ts` imports, including `/dashboardx` not redirecting and the app header rule skipping `_next` and `public/` files
- [x] Component test (B7): the placeholder dashboard page renders its Basque heading and text, and its metadata has the _Arbela_ title and `noindex`
- [x] Manual (B1, B2, B5 under `next dev`): `http://app.localhost:3000/`, `/favicon.ico` and `/manifest.webmanifest` on both hosts, and `http://localhost:3000/dashboard` redirecting

**To-do:**

- [x] Resolve risk 3 with a quick preview and `curl --resolve`; adjust the approach if the host doesn't reach Next.js
- [x] Add the app host constant (production `app.kode.eus`, `app.localhost` under `next dev`, from `process.env.NODE_ENV` as `next.config.ts` already reads it) in a module both `next.config.ts` (by relative path) and the tests import, e.g. `src/shared/routing/hosts.ts`
- [x] Add the `beforeFiles` rewrite matched on the app host, excluding `_next` and the `public/` files (risk 2), to `/dashboard/:path*`
- [x] Add the permanent redirect from `/dashboard` and `/dashboard/:path*` on any host but the app host to the app host's origin
- [x] Split `headers()` into a site entry (`missing` the app host) and an app entry (`has` the app host, same paths as the rewrite) with the dashboard CSP, `Cache-Control: private, no-store` and `X-Robots-Tag: noindex`
- [x] Add `src/app/dashboard/page.tsx`: Basque copy in `messages/eu.json` (`dashboard_placeholder_…` keys), metadata with the _Arbela_ title and `robots: { index: false }` from `generateMetadata()`
- [x] Write `scripts/check-hosts.sh`: Bash that runs on macOS's `/bin/bash` 3.2 and Ubuntu, `set -euo pipefail`, clean under ShellCheck and shfmt; it builds the Worker once (`paraglide`, then `opennextjs-cloudflare build`), starts `opennextjs-cloudflare preview` itself, waits for it to answer, stops it on exit (trap), and prints each failed check. Add a `check:hosts` script to `package.json`
- [x] CI: in the QA job, replace the pull-request-only "Build the Worker" step with `bun run check:hosts` on every run, so the Worker is built once and tested
- [x] `AGENTS.md`: add `dashboard_…` to the Copy section's key prefixes, and say under Worktrees that the dashboard is on `app.localhost:<port>` under `bun run dev`
- [x] Write the **Dashboard** entry to `docs/GLOSSARY.md` (confirm _Arbela_ first)

**Verify:**

- [x] `bun run qa` and `bun run check:hosts` pass with zero warnings; the CI QA job runs the smoke test and passes.
- [x] Under `bun run dev`, `app.localhost:3000` shows the placeholder and `localhost:3000` the QR generator, with their own headers.

## Phase 2: Serve app.kode.eus ✅

> Skills: none

**Description:** Adds the Custom Domain and the docs. Deploying it puts `app.kode.eus` live, so it ends with the check on the real zone that 0008 asks for.

**Outside-in TDD checklist:**

- [x] Manual (B8, B9): after the deploy, `curl -sI https://app.kode.eus/`, `https://kode.eus/` and `https://kode.eus/dashboard`: right status, headers, no `Set-Cookie`

**To-do:**

- [x] Add `{ "pattern": "app.kode.eus", "custom_domain": true }` to `routes` in `wrangler.jsonc`, with a comment pointing at 0008
- [x] `docs/SECURITY_HEADERS.md`: the policy per host, and the dashboard's own headers (done with phase 1, after the local review)
- [x] `docs/DEPLOYMENT.md`: the second Custom Domain, and that its DNS record belongs to Wrangler
- [x] `docs/ARCHITECTURE.md` "Where the code is today": `app.kode.eus` exists and is routed by host
- [x] After the deploy, run the B8 check and record the result in the plan

**Verify:**

- [x] `bun run qa` and `bun run check:hosts` pass.
- [x] B8 and B9 hold on the real zone: on 2026-11-30, `app.kode.eus/` answered `200` with `cache-control: private, no-store`, `x-robots-tag: noindex` and the dashboard CSP; `kode.eus/` answered `200` with the site's headers; `kode.eus/dashboard` answered `308` to `https://app.kode.eus/`; none set a cookie.

## Next step

None: every phase is done. The board picks the next plan.
