# Research: `app.kode.eus`, the same Next.js app or a separate deployment

**Date:** 2026-11-30
**Status:** Feasible with caveats (recommend the same app, routed by host with rewrites; check it on `bun run preview` before building the dashboard)

## Summary

Issue #4 asks whether the dashboard on `app.kode.eus` ([0004](../decisions/0004-dashboard-on-subdomain.md)) should be served by the same Next.js app and Worker as `kode.eus`, routed by host, or by a deployment of its own. One OpenNext Worker can take both hostnames as Custom Domains, and Next.js rewrites, redirects and headers can match on the host without `proxy.ts`, which OpenNext still calls experimental. The bundle has plenty of room, and the security goal of 0004 comes from the two origins, not from two Workers. A separate deployment would buy failure isolation at the cost of splitting the repository into two apps. Recommendation: the same app, with every `app.kode.eus` path rewritten to an internal `/dashboard` segment, after a short check on `workerd`.

## Current state

- One Next.js 16.4.6 app built by `@opennextjs/cloudflare` 1.20.17 into one Worker, `kode`, on `kode.eus` as a Custom Domain (`wrangler.jsonc`). No `proxy.ts`, no rewrites; `next.config.ts` sends one Content Security Policy for every path.
- The built Worker is 4.6 MiB, 0.97 MiB gzipped (`wrangler deploy --dry-run`, 2026-11-30).
- [0004](../decisions/0004-dashboard-on-subdomain.md) puts the dashboard, sign-in and API on `app.kode.eus` with a host-only session cookie, and leaves this choice open. [0006](../decisions/0006-redirect-worker.md) serves `kode.eus/k/*` and `/q/*` from a Worker of their own, so neither choice here touches redirects.
- The locale-routing spike recommends static rewrites over a proxy ([paraglide-js-for-copy.md](paraglide-js-for-copy.md#spike-results-locale-routing)), and [URLS.md](../URLS.md) gives bio pages every unknown first segment on `kode.eus`.
- The code follows vertical slices under `src/` with one `src/app/` for routes ([AGENTS.md](../../AGENTS.md#architecture)). Issue #9 builds the host routing; #11 (sign-in) and #14 (dashboard shell) build on it.

## Findings

### Can one Worker serve both hosts?

Yes. A Worker can have several Custom Domains ("You can add multiple Custom Domains"), each matching its hostname exactly, so `wrangler.jsonc` gains `{ "pattern": "app.kode.eus", "custom_domain": true }` next to `kode.eus`. Deploying creates the DNS record and certificate, as it did for `kode.eus`.

### Routing by host without a proxy

- Next.js `rewrites`, `redirects` and `headers` take `has: [{ type: "host", value: "…" }]` (and `missing`). OpenNext's routing layer implements the `host` condition against the request's hostname (`@opennextjs/aws` `core/routing/matcher.js`), so no `proxy.ts` is needed.
- `proxy.ts` runs on the Node.js runtime in Next.js 16, which OpenNext supports only experimentally since 1.20.3. Recent issues show the cost: a no-op proxy bundled at about 4.6 MB (#1373), and 1.20.18 answering 500 to every request carrying a Cookie header (#1506), which is every dashboard request. Rewrites avoid that code path, as the locale spike already chose.
- A shape that works with the slug rules:
    - Dashboard routes live under an internal segment, `src/app/dashboard/…`, with their own root layout (a route group per host), so public layouts and dashboard layouts share nothing they don't import.
    - A `beforeFiles` rewrite with `has: host = app.kode.eus` sends `/:path*` to `/dashboard/:path*`, so `app.kode.eus/`, `/esteka/abc` and `/api/…` all land in the dashboard, and a bio page path on `app.kode.eus` is a dashboard 404.
    - A redirect with `has: host = kode.eus` sends `/dashboard/:path*` to `https://app.kode.eus/:path*`, so the internal segment is never a page on `kode.eus`; `dashboard` joins the reserved words in [URLS.md](../URLS.md).
    - Static assets (`/_next/static/…`) are served by the assets binding before the Worker runs, on either host.
    - The host value comes from one constant (`app.kode.eus` in production, `app.localhost` in development), since browsers resolve `*.localhost` to the loopback address.
- Headers per host: a `headers()` entry with `has: host` gives the dashboard its own CSP and `Cache-Control: private, no-store`, and keeps the public pages' policy as it is.

### Host-specific bugs in a shared Worker

- OpenNext used to pin the origin of the first request an isolate served in a global, so a Server Action `redirect()` on one host rendered the page for the other host (#1413). It was fixed in October 2026 (#1414) and the fix is in 1.20.17.
- The same initialiser still pins `OPEN_NEXT_ORIGIN` from the first request, but it only feeds an external middleware bundle, which KODE doesn't have.
- This class of bug is the main caveat: any per-isolate global that remembers a host breaks a multi-host Worker. A test that hits both hosts on one `bun run preview` server, in both orders, guards it.

### Security

- 0004's protection comes from the origin: the session cookie is host-only on `app.kode.eus`, so no response from `kode.eus` carries it and no script on `kode.eus` can read it. Running both hosts in one Worker doesn't change that; the server code is ours either way.
- Same-site caveat, true of either choice: `kode.eus` and `app.kode.eus` are the same site, so `SameSite=Lax` doesn't stop a form on a `kode.eus` page from posting to `app.kode.eus` with the cookie. Server Actions check that the `Origin` matches the host; route handlers under `/api` must check `Origin` too, and bio pages never render user HTML or forms.

### Size, CPU and failure isolation

- Cloudflare's limits page now gives 64 MiB uncompressed per Worker on both plans with no compressed limit; OpenNext's docs still quote 3 MiB (free) and 10 MiB (paid) compressed. Either way, 0.97 MiB gzipped leaves room for the dashboard.
- Dashboard renders are dynamic (they read the session) and cost CPU on the same isolates as bio pages. #1381 reports SSR renders degrading an isolate until it fails with `exceededCpu`; in one Worker, a heavy dashboard could take bio pages down with it. The paid plan's CPU limit and the edge cache planned for bio pages soften this.
- A bad deploy breaks both hosts at once in one Worker. Redirects are already isolated by 0006.

### A separate deployment

- **Two Next.js apps** (workspaces such as `apps/site` and `apps/dashboard`, with the slices moved to shared packages): independent deploys, failures, CSP and bundles, but it restructures the repository, duplicates the Next.js, OpenNext, Paraglide, Tailwind, lint and test setup, needs two dev servers, and loosens the slice rules that oxlint enforces today within one `src/`.
- **One codebase built twice**, each build keeping only one host's routes: Next.js has no supported way to drop routes per build, so it would mean renaming files or `pageExtensions` tricks.
- Both share D1, KV and R2 through bindings either way, so the data layer gives no reason to split.

## Known issues and risks

| Risk                                                                                       | Severity | Mitigation                                                                                                             |
| ------------------------------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| A per-isolate global remembers the first host and leaks it into the other host's responses | High     | Keep OpenNext current; a preview test that requests both hosts in both orders and checks redirects, links and metadata |
| `has: host` rewrites behave differently on `workerd` than in `next dev`                    | Medium   | Spike on `bun run preview` with `Host` headers before the dashboard is built (#9)                                      |
| A heavy dashboard render degrades isolates that also serve bio pages                       | Medium   | Paid plan CPU limit; edge cache for bio pages (#33); split into a second deployment if it shows up in practice         |
| A form on `kode.eus` posts to `app.kode.eus` with the session (same site)                  | Medium   | Check `Origin` on every state-changing request; bio pages render no user HTML or forms                                 |
| One bad deploy takes down the site and the dashboard together                              | Low      | QA gate before deploy, Cloudflare rollback; redirects stay up (0006)                                                   |
| The internal `/dashboard` segment collides with a username                                 | Low      | Add `dashboard` to the reserved words; redirect it to `app.kode.eus`                                                   |

## Integration path (high level)

1. Settle the choice in a decision record (0008).
2. Spike (#9): add `app.kode.eus` as a Custom Domain, the host rewrite, redirect and headers, a placeholder dashboard page, and a preview test that hits both hosts; check it on `bun run preview` and on the real zone.
3. Move the CSP into a per-host `headers()` entry, and update [SECURITY_HEADERS.md](../SECURITY_HEADERS.md) and [DEPLOYMENT.md](../DEPLOYMENT.md).
4. Build sign-in (#11) and the dashboard shell (#14) under `src/app/dashboard/`.

## Open questions

- Do `has: host` rewrites in `beforeFiles` combine cleanly with the locale rewrites that come with a second language? Check when the locale routing is adapted ([URLS.md](../URLS.md)).
- Does the dashboard need a nonce-based CSP? It serves no user content, so the current policy may do; decide with open decision 8 in [ARCHITECTURE.md](../ARCHITECTURE.md).
- Is a dashboard render heavy enough to hurt bio pages on the same isolates? Measure once both exist.

## Sources

- Cloudflare: [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [Limits](https://developers.cloudflare.com/workers/platform/limits/)
- OpenNext: [Overview and supported features](https://opennext.js.org/cloudflare), [Multi-worker](https://opennext.js.org/cloudflare/howtos/multi-worker), [Custom worker](https://opennext.js.org/cloudflare/howtos/custom-worker), [Known issues](https://opennext.js.org/cloudflare/known-issues); `node_modules/@opennextjs/aws/dist/core/routing/matcher.js`, `node_modules/@opennextjs/cloudflare/dist/cli/templates/init.js`
- Next.js 16 docs in `node_modules/next/dist/docs/`: `rewrites.md`, `headers.md`, `redirects.md`, `proxy.md`
- opennextjs-cloudflare issues: #1413 and PR #1414 (Server Action redirects rendered for the isolate's first host), #1506 (`proxy.ts` 500 with a Cookie header in 1.20.18), #1373 (`proxy.ts` bundle size), #1381 (SSR renders degrade an isolate), #1347 (cache purge across zones)
- KODE: `wrangler.jsonc`, `next.config.ts`, `open-next.config.ts`, [0004](../decisions/0004-dashboard-on-subdomain.md), [0006](../decisions/0006-redirect-worker.md), [URLS.md](../URLS.md), [paraglide-js-for-copy.md](paraglide-js-for-copy.md)
