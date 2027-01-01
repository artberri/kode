<!-- Board: ./board.md -->

# Plan: Record hits

**Issue:** #38, and the short link part of #37 (epic #36)

**Autopilot:** on

## Goal

Settle how hits are counted, bio page buttons included, then have the redirect Worker record each visit to a short link in Analytics Engine, with bots flagged and unique visitors countable for one day, without slowing or risking a redirect.

## Behaviour

- **B1.** A `GET` visit that redirects through an active link records one hit: `click` for `/k/`, `qr` for `/q/`, in any letter case. — _proved by:_ workers/**tests**/redirect.test.ts "records one %s hit for %s"
- **B2.** A `HEAD` request, another method, a prefetch the browser makes before anyone clicks (`Sec-Purpose` or `Purpose`), and a paused, blocked or unknown link record nothing; the answer is the same as without the header. — _proved by:_ workers/**tests**/redirect.test.ts "records nothing for %s"
- **B3.** When recording fails or is slow, the redirect answers as before, with the same status and headers and no added wait. — _proved by:_ workers/**tests**/redirect.test.ts "answers the same when recording fails"
- **B4.** A hit holds only the fields of STATS_PRIVACY.md's table. The IP address, the full user agent, and the referrer's path and query are never written or logged. — _proved by:_ src/stats/application/**tests**/record-hit.acceptance.test.ts "records one hit with the fields of STATS_PRIVACY.md and nothing else"
- **B5.** The campaign is the `utm_*` of the visited address, lowercased and cut to 100 characters, never the link's own campaign. A visit without them records none. — _proved by:_ record-hit.acceptance.test.ts "records no campaign…", redirect.test.ts "reads the campaign from the visited address"
- **B6.** The language is the primary tag of the first `Accept-Language` entry; the referrer is its host, lowercased and without `www.`. A missing or malformed header records an empty value and never fails the hit. — _proved by:_ visit-facts.test.ts; record-hit.acceptance.test.ts "records empty language, referrer and region…"
- **B7.** A hit from a known bot, a link-preview fetcher (WhatsApp, Telegram, Slack…) or a request with no user agent is recorded and flagged as a bot. An in-app browser (Instagram, TikTok…) is a person, not a bot. — _proved by:_ user-agent.test.ts; record-hit.acceptance.test.ts "flags a link-preview fetcher…", "takes an in-app browser for a person"
- **B8.** The same IP address and user agent give the same visitor hash on one link in one UTC day, and a different one on another link or another day. — _proved by:_ record-hit.acceptance.test.ts "the daily visitor hash"
- **B9.** With no salt for the day, the hit is recorded without a visitor hash. — _proved by:_ record-hit.acceptance.test.ts "records the hit without a hash when the day has no salt"
- **B10.** Each night the salts for today and tomorrow exist: a missing one is made, an existing one is never replaced. Each expires at the end of its UTC day. — _proved by:_ prepare-daily-salts.acceptance.test.ts; daily-salt-store.contract.test.ts; jobs.integration.test.ts "makes the daily salts"
- **B11.** Every text field is cut to a fixed length, the referrer's host included, since visitors write them. — _proved by:_ record-hit.acceptance.test.ts "cuts the campaign and the referrer's host"
- **B12.** The region is recorded with its country (`ES-PV`), and is empty when either is missing. — _proved by:_ visit-facts.test.ts regionOf

## Context

### Sources

- [brief.md](brief.md) (D1 to D6); [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md); decisions [0006](../../../docs/decisions/0006-redirect-worker.md), [0007](../../../docs/decisions/0007-analytics-engine-stats.md), [0013](../../../docs/decisions/0013-stats-totals-shape.md), [0017](../../../docs/decisions/0017-logging.md), [0022](../../../docs/decisions/0022-command-query-classes-and-diod.md).

### Key files

| Area             | Files                                                                                                                                                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Redirect Worker  | [workers/redirect.ts](../../../workers/redirect.ts) (`respond`), [redirect.test.ts](../../../workers/__tests__/redirect.test.ts), [wrangler.redirect.jsonc](../../../wrangler.redirect.jsonc)                                                   |
| Resolving a link | [resolve-redirect.ts](../../../src/short-links/application/resolve-redirect.ts) (`ResolveRedirect`, `ResolveRedirectResult`), [redirect-directory.ts](../../../src/short-links/application/redirect-directory.ts) (`RedirectEntry.shortLinkId`) |
| Jobs Worker      | [workers/jobs.ts](../../../workers/jobs.ts) (`DAILY_JOBS`), [workers/jobs-container.ts](../../../workers/jobs-container.ts)                                                                                                                     |
| Docs             | [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Bio pages, Stats pipeline, open decisions 2 and 7), [GLOSSARY.md](../../../docs/GLOSSARY.md) (Planned terms), [privacy.eu.mdx](../../../src/app/pribatutasuna/privacy.eu.mdx)                 |

### Terms

- **Hit** (updated, from Planned terms): one visit to a short link or bio page, recorded once. Its kinds are `click` (`/k/`), `qr` (`/q/`), `button` (a bio page button that leads straight to its destination, built in E4) and `view` (a bio page, built in E4). Code: `Hit` and `HitKind`. Basque: _Bisita_; a `click` is a _Klika_, a `qr` an _Eskaneatzea_ (confirmed); `button` and `view` are named in E4. Never `event`, which is the Event content type. Glossary: `docs/GLOSSARY.md`. Phase 2.
- **Daily salt** (new): the random key of one UTC day that turns a visitor into that day's hash, made ahead and gone when its day ends. Code: `DailySalt`. Basque: none. Glossary: `docs/GLOSSARY.md`. Phase 3.
- **Daily visitor** (updated, stays in Planned terms until plan 02 counts them): Basque: _Bisitari bakarra_ (confirmed). Phase 3.

### Contracts

- **Decision record:** `docs/decisions/<next number>-bio-page-button-clicks.md`, holding D1 to D4 of the brief with the alternatives (every button through `/k/`; showing the real URL but navigating through `/k/`), added to the README's list.
- **Amendments,** each with a dated `Amended` line:
    - 0007: the salt expires by itself, written a day ahead by the daily job, not the 5-minute one; the totals are read through the Analytics SQL binding.
    - 0013: no foreign keys to other slices; `account_id` on every row; `stats_daily` also keeps `hits`, and a row of kind `all` with the visitors over every kind; figures per day use UTC days, for visits and visitors alike, and only the hour of day, the day of week and the last 24 hours are shown in `TIME_ZONE` ([dates.ts](../../../src/shared/i18n/dates.ts)); each breakdown keeps its 100 commonest values per hour and the rest as "Other"; the live view of the last 30 minutes, and its finer buckets, give way to the last 24 hours, from the hourly totals.
- **Slice:** `src/stats/`, with `domain/`, `application/` and `infrastructure/`.
- **Use cases:** commands `RecordHit` (input: the kind, the link's id and the request's facts, the IP address among them, used in memory only) and `PrepareDailySalts`. Their log lines hold the outcome only.
- **Ports:** `HitRecorder` (adapter over `AnalyticsEngineDataset.writeDataPoint`) and `DailySaltStore` (adapter over KV).
- **`ResolveRedirectResult`:** the `redirect` status also carries `shortLinkId`. Consumers: `workers/redirect.ts` and the use case's and Worker's tests.
- **Bindings:** `HITS`, an `analytics_engine_datasets` entry with dataset `kode_hits`, in `wrangler.redirect.jsonc`; regenerated types (`bun run cf-typegen`).
- **Event layout:** the link's id is the index; the order of the blobs is one table in the slice, which plan 02 reads, and a new field only ever goes at the end.
- **KV:** `stats-salt:<YYYY-MM-DD>` in the `LINKS` namespace, which both Workers already bind. A short link code never holds a colon, so the two can't collide.

## Open questions and risks

| #   | Question or risk                                                                                        | Source   | Affects | Status                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------- | -------- | ------- | -------------------------------------------------------------------------------------------------- |
| 1   | How bio page buttons are counted.                                                                       | Planning | Phase 1 | Resolved: D1 to D3                                                                                 |
| 2   | A deploy with the binding can fail with error 10089 when Analytics Engine isn't enabled on the account. | Research | Phase 2 | Resolved: the user enables it before merging, as the phase's sign-off says                         |
| 3   | A user agent library or our own parser.                                                                 | Planning | Phase 2 | Resolved: our own small pure function; only families are kept, and the redirect Worker stays light |
| 4   | Recording bio page views and button clicks.                                                             | #37      | E4      | Deferred: there are no bio pages yet, so #37 stays open                                            |
| 5   | A browser that prefetched a link may not ask again on the click, so that visit is missed.               | Audit    | Phase 2 | Resolved: accepted; counting prefetches would count visits nobody made                             |
| 6   | The region is only the first level.                                                                     | Audit    | Phase 1 | Resolved: accepted by the user                                                                     |

## Phase 1: Record how hits are counted ✅

> Sign-off: read the decision record and the amendments to 0007 and 0013

**Description:** The decisions the rest of the board builds on, in one docs-only pull request.

**To-do:**

- [x] Write the decision record and add it to `docs/decisions/README.md`
- [x] Amend 0007 and 0013
- [x] Update `docs/ARCHITECTURE.md`: the bio page button paragraph, the stats tables and pipeline, and open decisions 2 and 7
- [x] Update `docs/STATS_PRIVACY.md`: the `button` kind, the salt that expires at the end of its day, and the region, which is the first level Cloudflare gives (Euskadi, not Gipuzkoa), since a finer one would need the city
- [x] Replace the live view of the last 30 minutes with the last 24 hours in `docs/STATS_PRIVACY.md` and `docs/MVP.md`
- [x] Correct `docs/SCANNER_COMPATIBILITY.md`: the real-phone check of the uppercase `/Q/` address is done, as plan 02 of the dynamic QR board records

**Verify:**

- [x] No document still says a button leads through `/k/` by default, or that stats tables reference another slice's
- [x] `bun run format:check` passes

## Phase 2: Write one event per visit ✅

> Sign-off: enable Analytics Engine on the Cloudflare account before merging, or the deploy can fail

**Description:** The redirect Worker records each visit, with bots flagged, and no visitor hash yet.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B4, B5, B6, B7, B11, B12): `RecordHit`, with an in-memory `HitRecorder`
- [x] Worker test (B1, B2, B3): `respond` records what it should, and answers the same when the recorder throws
- [x] Unit test (B6, B7): the user agent, language and referrer functions, over a table of real headers
- [x] Contract test: `HitRecorder`, against the fake and the real adapter over a stub dataset

**To-do:**

- [x] Create the slice, with `Hit`, `HitKind` and the parsing functions in `domain/`
- [x] Add `RecordHit`, `HitRecorder`, its fake and its Analytics Engine adapter
- [x] Return `shortLinkId` from `ResolveRedirect`
- [x] Record from `workers/redirect.ts` with `ctx.waitUntil`, built by hand like `ResolveRedirect`; update its comments, which say the query string is ignored
- [x] Add the `HITS` binding and regenerate the types
- [x] Say in `docs/DEPLOYMENT.md` that Analytics Engine must be enabled
- [x] Check that `privacy.eu.mdx` describes every recorded field, and change it only where it doesn't
- [x] Write this phase's **Terms** to the glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`)
- [x] `bun run dev:redirect` still redirects, and `wrangler deploy --dry-run` lists the binding

## Phase 3: Count each visitor once a day ✅

**Description:** The daily salt and the visitor hash. The existing 03:00 UTC run makes the salts, so visitors are counted while the roll-up is off.

**Outside-in TDD checklist:**

- [x] Acceptance test (B8, B9): `RecordHit` with a salt, without one, on two links and on two days
- [x] Acceptance test (B10): `PrepareDailySalts`, with a fixed clock
- [x] Contract test: `DailySaltStore`, against the fake and KV, the expiry included

**To-do:**

- [x] Add `DailySalt`, `DailySaltStore`, its fake and its KV adapter, which writes with an absolute `expiration`
- [x] Hash as STATS_PRIVACY.md says, with Web Crypto
- [x] Add `PrepareDailySalts` to `DAILY_JOBS` and to the jobs container
- [x] Write this phase's **Terms** to the glossary; the commit that ends the plan closes #38 and leaves #37 open

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`)
- [x] The jobs Worker's integration test shows both salts after a daily run, and the same ones after a second

## Next step

Plan complete: archive it with the closing commit.
