<!-- Board: ./board.md -->

# Plan: Redirect Worker

**Issue:** #18 (epic #15)

## Goal

Serve `kode.eus/k/<code>` and `kode.eus/q/<code>` from a dedicated Worker, as [0006](../../../docs/decisions/0006-redirect-worker.md) decided: first prove that its routes win over the app's Custom Domain, then answer from KV with a redirect, the paused-link page or a 404. No stats event yet (E5, #37).

## Behaviour

- **B1.** Every request to `kode.eus/k/*`, `/K/*`, `/q/*` and `/Q/*` reaches the redirect Worker, not the app (a route's path matches with its case, so each prefix gets its own route); every other path on `kode.eus` and `app.kode.eus` still reaches the app. — _proved by:_ manual, in production after phase 1's deploy (no test can see route precedence): checked 2026-12-10, all four prefixes answer the Worker's empty 404 (405 to a `POST`), and `/` and `app.kode.eus/` answer the app
- **B2.** The code is the path's segment after `/k/` or `/q/`, lowercased, so `/Q/ABC234` and `/k/abc234` lead to the same link; a trailing slash is ignored; anything after another `/` answers 404. — _proved by:_ `resolve-redirect.acceptance.test.ts`, "redirects %s to the active link's destination, campaign included" and "answers not-found for %s"
- **B3.** An active link answers `302` to its redirect entry's destination, with `Cache-Control: no-store` and `X-Robots-Tag: noindex`. A query string on the short link is ignored: `/k/abc234?x=1` redirects to the destination as stored. — _proved by:_ `workers/__tests__/redirect.test.ts`, "redirects %s to the link's destination, uncached and unindexed" and "ignores the short link's query string, and redirects to the destination as stored"
- **B4.** A paused link answers `302` to `https://kode.eus/esteka-etenda`, with its code in `?k=` for the page's report link (B8). — _proved by:_ `workers/__tests__/redirect.test.ts`, "sends a paused link to the paused-link page, which names its code"
- **B5.** An unknown or deleted code, or a malformed path, answers `404` with a small Basque page that links to `kode.eus` and loads nothing from anywhere. — _proved by:_ `workers/__tests__/redirect.test.ts`, "answers 404 to %s with a small Basque page that loads nothing" and "allows the 404 page's own style by its hash, and nothing else"
- **B6.** Only `GET` and `HEAD` redirect; other methods answer `405`. — _proved by:_ `workers/__tests__/redirect.test.ts`, "redirects a HEAD as it does a GET" and "answers 405 to a %s, naming the methods it allows"
- **B7.** The Worker sets no cookie and keeps working when the app is down: it reads only KV. — _proved by:_ `workers/__tests__/redirect.test.ts`, "sets no cookie on %s"; `workers/redirect.ts` binds only `LINKS`
- **B8.** `kode.eus/esteka-etenda` is a site page in Basque saying the link is paused, with "Salatu esteka hau" to `/salatu?k=<code>` (plan 04); its slug is in the slug table, so it is a reserved word. — _proved by:_ `paused-link.test.tsx`, "says the link is paused" and "links the report form to the paused link's code"; `reserved-words.test.ts`, "reserves every slug of every site page in every language"
- **B9.** Redirects answer in under 50 ms at p95 at the edge. — _proved by:_ manual, measured after the deploy (a test can't measure the edge)

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Paused, unknown, deleted; No stats in E2).
- [0006](../../../docs/decisions/0006-redirect-worker.md), [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Redirect path), [URLS.md](../../../docs/URLS.md) (Resolving a path), [0024](../../../docs/decisions/0024-jobs-worker.md) (how the jobs Worker is set up, deployed and typed), [docs/research/redirect-path-worker-vs-next-route.md](../../../docs/research/redirect-path-worker-vs-next-route.md).
- Design: `EstekaEtenda` on the page designs canvas (<https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>).

### Key files

| Area                    | Files                                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A second Worker to copy | [wrangler.jobs.jsonc](../../../wrangler.jobs.jsonc), [workers/jobs.ts](../../../workers/jobs.ts), `package.json` (`dev:jobs`, `deploy:jobs`, `cf-typegen:jobs`), `cloudflare-jobs-env.d.ts`            |
| Deploy                  | [.github/workflows/ci.yml](../../../.github/workflows/ci.yml) (deploy job), [scripts/check-binding-ids.mts](../../../scripts/check-binding-ids.mts), [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md) |
| Slice                   | `src/short-links/application/` (plan 03: `RedirectDirectory`, the KV entry)                                                                                                                            |
| Site page               | [src/shared/routing/pages.ts](../../../src/shared/routing/pages.ts), [src/shared/routing/reserved-words.ts](../../../src/shared/routing/reserved-words.ts), `src/app/`                                 |
| Headers                 | [next.config.ts](../../../next.config.ts), [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md)                                                                                               |

### Contracts

- **`wrangler.redirect.jsonc`:** name `kode-redirect`, entry `workers/redirect.ts`, four routes `{ "pattern": "kode.eus/k/*", "zone_name": "kode.eus" }`, `kode.eus/K/*`, `kode.eus/q/*` and `kode.eus/Q/*`, the `LINKS` KV binding with the id `wrangler.jsonc` has (checked by `check-binding-ids.mts`), no D1, no secrets, `workers_dev: false`.
- **Scripts:** `dev:redirect`, `deploy:redirect`, `cf-typegen:redirect` (`RedirectEnv`, `cloudflare-redirect-env.d.ts`), and `cf-typegen` runs it too.
- **CI:** the deploy job deploys the redirect Worker after the app, from the same commit.
- **Use case:** a query `ResolveRedirect` in `src/short-links/application/` (input: the path; output `redirect` with `location`, `paused` or `not-found`), and a `get(code)` on `RedirectDirectory` (fake and KV adapter, in the contract test).
- **Site page:** `{ id: "paused-link", eu: "esteka-etenda", es: "enlace-pausado", en: "paused-link" }` in the slug table, rendered only in Basque for now; messages `paused_link_…`.

### Dependencies

- Plan 03: the KV entry and `RedirectDirectory`. Plan 04: `/salatu`, which the paused page links to.

## Open questions and risks

| #   | Question or risk                                                                                                                                            | Source | Affects | Status                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | 0006 holds only if a path route wins over the Custom Domain on `kode.eus`.                                                                                  | 0006   | Phase 1 | Resolved: phase 1 ships a Worker that answers 404 to everything and the user checks production before phase 2   |
| 2   | If the routes don't win, 0006 has to be revisited before phase 2.                                                                                           | 0006   | Phase 2 | Resolved: phase 2 waits on phase 1's check; a failed check stops the plan for a new decision                    |
| 3   | A route's path is case-sensitive on Cloudflare, and a printed QR holds `/Q/`.                                                                               | Audit  | Phase 1 | Resolved: four routes, one per case of each prefix; the Worker lowercases the code                              |
| 4   | A code nobody opened for a while isn't cached at the edge, and KV fetches it from its central store in tens of milliseconds, which can push p95 past 50 ms. | Audit  | Phase 2 | Resolved: measured after the deploy (B9); if it matters, KV's `cacheTtl` or caching the response is a follow-up |
| 5   | Building a diod container per request costs CPU on the one path with a tight budget.                                                                        | Audit  | Phase 2 | Resolved: `workers/redirect.ts` builds `ResolveRedirect` directly with the KV adapter, no container             |

## Phase 1: Put a redirect Worker on /k/ and /q/ ✅

**Description:** A Worker that answers 404 to every request on its routes, deployed from CI, so the route precedence is checked in production before any link exists.

**Outside-in TDD checklist:**

- [x] Unit test: `workers/__tests__/redirect.test.ts`, the Worker's `fetch` answers 404 to any path, and 405 to a `POST`

**To-do:**

- [x] `wrangler.redirect.jsonc`, `workers/redirect.ts`, the scripts and types in Contracts (`bun run cf-typegen` with no `.open-next/` on disk)
- [x] The deploy step in [ci.yml](../../../.github/workflows/ci.yml) and the `LINKS` id check for the new config
- [x] Document the Worker in DEPLOYMENT.md and ARCHITECTURE.md (Where the code is today), and its port in AGENTS.md's server table

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] After the deploy, by hand (B1): `curl -I` on `https://kode.eus/k/abc234`, `/K/abc234`, `/q/abc234` and `/Q/ABC234` each answers the Worker's 404, and `https://kode.eus/` and `https://app.kode.eus/` still answer the app.

## Phase 2: Redirect short links from KV

**Description:** The real answers: redirect, paused page, 404, and the paused-link site page.

> Design: `EstekaEtenda` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>

**Outside-in TDD checklist:**

- [x] Acceptance test (B2, B3, B4, B5): `ResolveRedirect` with `InMemoryRedirectDirectory`, including a query string and `/Q/ABC234`
- [x] Contract test: `RedirectDirectory.get`, fake and KV
- [x] Unit test (B3, B5, B6, B7): `workers/__tests__/redirect.test.ts`, the Worker's `fetch` with an in-memory directory: status, `Location`, headers, no `Set-Cookie`
- [x] Component test (B8): the paused-link page renders its heading and the `/salatu?k=<code>` link

**To-do:**

- [x] `ResolveRedirect`, `RedirectDirectory.get` and its KV implementation
- [x] `workers/redirect.ts` builds `ResolveRedirect` directly with `KvRedirectDirectory` (no container, risk 5) and maps the result to a response; the 404 page is a constant HTML string with its own inline style
- [x] The `esteka-etenda` site page and its slug; the reserved-words test passes

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] On `bun run dev:redirect` with a KV entry put by hand: an active code redirects, a paused one goes to `/esteka-etenda`, an unknown one answers 404.
- [ ] After the deploy, by hand: scan a test link's `HTTPS://KODE.EUS/Q/<CODE>` with a phone, and measure p95 with a few hundred requests from two locations (B9); record the result in the pull request.
    - 2026-12-19, from Madrid (Cloudflare `MAD`), on `kode.eus/k/zm2nk8`: 300 requests over one reused connection, all `302`, server time p50 18.8 ms, **p95 24.8 ms**, p99 45.8 ms, max 61.6 ms; with a new TLS connection each, p50 67 ms and p95 96 ms end to end. `/Q/ZM2NK8` answers the same `302`; neither sets a cookie. The pull request had merged, so the result is recorded here.
    - Still to do: the phone scan, and the same timing from a second location.

## Next step

Phase 2: merge its pull request, then, after the deploy, scan a test link's QR code with a phone and measure p95 (the last Verify item, B9), and mark phase 2 ✅ in the commit that archives the plan's board entry.
