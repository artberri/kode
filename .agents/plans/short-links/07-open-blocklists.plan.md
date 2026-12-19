<!-- Board: ./board.md -->

# Plan: Check destinations against open blocklists

**Issue:** #19 (epic #15)

## Goal

Refuse a destination that public blocklists list as phishing, malware or a scam, or that breaks a few simple rules, when a link is created or its destination changes. The lists are downloaded each night by the jobs Worker and checked on our own servers, so no destination, account or link is ever sent to a third party, and nothing ties KODE to a non-commercial licence.

The nightly import needs the Workers Paid plan (10 ms of CPU per cron run on the free plan isn't enough to parse the lists). KODE stays on the free plan until launch: the code ships and is tested, but the import's cron is added to `wrangler.jobs.jsonc` only on launch day, listed in `docs/LAUNCH.md`. Until then the list in production is empty and only the rules apply.

## Behaviour

- **B1.** Creating a link, or changing its destination, checks the final destination (with its campaign) against the blocklist; a listed one is refused as `unsafe-destination`, nothing is stored and no redirect entry is written. — _proved by:_ `create-short-link-blocklist.acceptance.test.ts` (refuses a destination on the blocklist…), `edit-short-link.acceptance.test.ts` (refuses a new destination on the blocklist…), `destination-checker.contract.test.ts`
- **B2.** A destination matches when its host, or any domain its host belongs to, is a listed domain (`login.evil.example` matches `evil.example`), or when it has a listed URL's host and its path starts with that URL's path. — _proved by:_ `blocklist-matching.test.ts` (lists a domain and every host under it; lists a URL's host only for…), `destination-checker.contract.test.ts`
- **B3.** A shared host on the allowlist (`github.io`, `pages.dev`, `sites.google.com`, `docs.google.com`…) never matches as a whole: only a listed URL or a listed subdomain under it refuses a destination. — _proved by:_ `blocklist-matching.test.ts` (never lists a shared host as a whole; lists a subdomain of a shared host…), `destination-checker.contract.test.ts`
- **B4.** A destination whose host is an IP address is refused as `ip-address`; one on another URL shortener (a fixed list in the domain) is refused as `other-shortener`. Both are rules in `parseDestination`, so they need no list. — _proved by:_ `destination.test.ts` (an IP address; on another shortener)
- **B5.** The form shows each refusal under the destination in Basque, keeping what was typed, and never says which list matched. — _proved by:_ `paste-link-form.test.tsx`, `short-link-form.test.tsx` (shows %o under its field)
- **B6.** An edit checks whenever the final address changes, so a new campaign checks too; an edit of the title alone, pausing, resuming and deleting never check. — _proved by:_ `edit-short-link.acceptance.test.ts` (checks a changed destination, or a changed campaign…; doesn't check an edit of the title alone…)
- **B7.** Each night the import downloads every feed, parses it and writes to D1 only what changed (new entries in, gone entries out). A feed that fails to download, or that answers with fewer than half the entries it had, keeps its previous entries, and its log line says `feed-unavailable` or `feed-shrank`. — _proved by:_ `src/short-links/application/__tests__/import-blocklist.acceptance.test.ts` (adds the new entries and removes the gone ones; keeps a feed's entries when it is unavailable; …fewer than half of them), `blocklist-parsers.test.ts` (can't read a page that isn't a list)
- **B8.** The import's log lines hold the feed and counts (added, removed, kept), never an entry; the check's log never holds the address. Nothing is sent to anyone: the import only downloads public files. — _proved by:_ `import-blocklist.acceptance.test.ts` (logs the feed and the counts, never an entry), `http-blocklist-feeds.test.ts` (sends nothing but the request for the file)
- **B9.** `bun run dev` and the tests never download a feed: tests stub `fetch`, and locally the import runs only when its cron is fired by hand. — _proved by:_ `workers/__tests__/blocklist-import.integration.test.ts` (`fetch` stubbed; nothing downloads on the daily cron); `http-blocklist-feeds.test.ts` stubs `fetch` too
- **B10.** In production nothing imports until launch: the import's cron is not in `wrangler.jobs.jsonc`, and an empty list refuses nothing. — _proved by:_ `wrangler.jobs.jsonc` and `docs/LAUNCH.md`, checked by hand; `blocklist-import.integration.test.ts` runs the import only on its own cron

## Context

### Sources

- [brief.md](brief.md); [MVP.md](../../../docs/MVP.md) (Abuse); [FOLLOW_UPS.md](../../../docs/FOLLOW_UPS.md) (the link check if KODE becomes a business); [0001](../../../docs/decisions/0001-self-host-everything.md); [0024](../../../docs/decisions/0024-jobs-worker.md).
- Revised on 2026-12-19: Google Safe Browsing dropped (its free API is non-commercial only and Google may reuse and share the URLs sent to it). Feeds researched the same day; each feed's licence was read then:
    - **CERT Polska Warning List**, `https://hole.cert.pl/domains/v2/domains.txt`: phishing domains, about 132k, 2.8 MB. "May be used by any user for any purpose, including commercial purposes" (<https://cert.pl/en/warning-list/>); no attribution, no implied endorsement.
    - **phishunt.io**, `https://phishunt.io/feed.txt`: about 860 phishing URLs, many on shared hosts, refreshed every 15 minutes. CC0 (<https://phishunt.io/tos/>, §7).
    - **ShadowWhisperer BlockLists**, `https://raw.githubusercontent.com/ShadowWhisperer/BlockLists/master/Lists/Malware` and `.../Lists/Scam`: about 27k and 6k domains, curated by hand. Unlicense.
    - Ruled out: URLhaus and ThreatFox (free for not-for-profit use only, Auth-Key needed since 2026-10-21), OpenPhish (non-commercial), PhishTank (no new sign-ups), and lists that aggregate them (Phishing.Database, Phishing Army, HaGeZi TIF). Infoblox (CC BY 4.0) is deferred: it needs a credit line.
- Workers free plan: 10 ms CPU per cron run, 100k D1 row writes a day ([DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), [0007](../../../docs/decisions/0007-analytics-engine-stats.md)).

### Key files

| Area      | Files                                                                                                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Use cases | `src/short-links/application/create-short-link.ts`, `edit-short-link.ts`                                                                                                                                                                    |
| Rules     | [src/short-links/domain/destination.ts](../../../src/short-links/domain/destination.ts) (`parseDestination`, `DestinationResult`)                                                                                                           |
| Jobs      | [workers/jobs.ts](../../../workers/jobs.ts) (`DAILY_JOBS`, `scheduled`), [workers/jobs-container.ts](../../../workers/jobs-container.ts), [wrangler.jobs.jsonc](../../../wrangler.jobs.jsonc), `workers/__tests__/jobs.integration.test.ts` |
| Storage   | [reylo/schema.sql](../../../reylo/schema.sql), `reylo/migrations/`, `src/short-links/infrastructure/queries/`                                                                                                                               |
| UI        | `src/short-links/infrastructure/ui/` (the paste field and the form, plan 06), [messages/eu.json](../../../messages/eu.json)                                                                                                                 |
| Policies  | [src/app/pribatutasuna/privacy.eu.mdx](../../../src/app/pribatutasuna/privacy.eu.mdx) (§5, Google as a processor), [src/app/baldintzak/terms.eu.mdx](../../../src/app/baldintzak/terms.eu.mdx) (§4, Google Safe Browsing)                   |

### Contracts

- **Port** `DestinationChecker` (`src/short-links/application/`): `unsafe(destinations: readonly string[]): Promise<ReadonlySet<string>>`, a list so plan 09 can batch. Adapters: `D1DestinationChecker` and `InMemoryDestinationChecker` in `__testing__/`, with a contract test for both. The matching rules (B2, B3) are a pure function in `domain/`, which both adapters use: the D1 one looks up the host, its parent domains and the listed URLs of that host in one query.
- **Port** `BlocklistFeeds` (`src/short-links/application/`): downloads one feed and answers its entries, or `unavailable`. Adapter: `HttpBlocklistFeeds` (`fetch`, one parser per feed format, each unit-tested on a sample of the real file); a fake in `__testing__/`.
- **Port** `BlocklistRepository`: the entries of one feed, replacing them by a diff, and when each feed was last imported.
- **Use case** `ImportBlocklist` (a command, `short_links.import_blocklist`), in the jobs container, run by its own cron expression, `30 2 * * *`, which `scheduled` tells apart from the daily jobs' `0 3 * * *` through `controller.cron`.
- **D1:** `blocklist_entries` (`feed`, `kind` `domain` or `url`, `host`, `value`; primary key `(feed, value)`, index on `host`) and `blocklist_imports` (`feed` primary key, `imported_at`, `entries`). `short_links.checked_at` (nullable), set when a check ran; plan 09 reads it.
- **`DestinationResult`** gains the reasons `ip-address` and `other-shortener`; `CreateShortLinkInvalid` and the edit's result gain `unsafe-destination` on the destination field.
- **Decision record** (`docs/decisions/<next number>-open-blocklists.md`): open blocklists checked locally instead of a lookup API, the feeds and their licences, the matching rules and the allowlist, the import on the jobs Worker and the Workers Paid plan from launch, and a paid feed (Spamhaus) if KODE becomes a business.
- **`docs/LAUNCH.md`** (new): what's left before the MVP launch, starting with switching to Workers Paid and adding the import's cron.
- **Glossary:** _Blocklist_ (`blocklist`, the entries the import keeps; Basque: none) and _Unsafe destination_ (`unsafe-destination`; Basque: the form's message only, none as a term).

### Dependencies

- Plan 03 (use cases), plan 06 (the form shows the error).

## Open questions and risks

| #   | Question or risk                                                               | Source              | Affects    | Status                                                                                                                                          |
| --- | ------------------------------------------------------------------------------ | ------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | v4 or v5 of Safe Browsing, and its quota.                                      | Planning            | —          | Resolved: Safe Browsing dropped on 2026-12-19 for open blocklists checked locally                                                               |
| 2   | Workers free plan: 10 ms CPU per cron run can't parse the lists.               | Revision            | Phase 1    | Resolved: Workers Paid from launch; until then the import's cron stays out of `wrangler.jobs.jsonc`, and `docs/LAUNCH.md` lists switching it on |
| 3   | The free plan's 100k D1 writes a day: the first import writes about 165k rows. | Revision            | Phase 1    | Resolved: the first import runs on Workers Paid (50M writes a month); after it, a night's diff is small                                         |
| 4   | The open lists catch less than Google, and CERT Polska aims at Polish users.   | Revision            | Phase 1    | Resolved: accepted for the MVP; reports (`/salatu`) cover the rest, and a paid feed goes in FOLLOW_UPS.md                                       |
| 5   | False positives: a list may hold a whole shared host, or a legitimate domain.  | Revision (research) | Phase 1, 2 | Resolved: the allowlist (B3); the refused owner writes to kaixo@kode.eus. An appeal flow is deferred                                            |
| 6   | Lookalike domains (punycode brands) and Infoblox's feed.                       | Revision            | —          | Deferred: lookalikes need a brand list and tuning; Infoblox needs a credit line                                                                 |
| 7   | A feed changes its format or URL.                                              | Revision            | Phase 1    | Resolved: the parser answers `unavailable` on what it can't read, so the feed keeps its entries (B7) and its log line shows it                  |

## Phase 1: Import the blocklists each night ✅

**Description:** The decision record, the D1 tables, the feeds, `ImportBlocklist` on its own cron in the jobs Worker, and `docs/LAUNCH.md`. Nothing checks a destination yet; the cron stays out of `wrangler.jobs.jsonc`.

> Sign-off: the decision record (Proposed); phase 2 waits until it is accepted.

**Outside-in TDD checklist:**

- [x] Acceptance test (B7, B8): `ImportBlocklist` with the fake feeds and repository: new, gone and kept entries; a feed unavailable; a feed that shrank by more than half; the log lines
- [x] Unit tests (B7): each feed's parser on a sample of its real file (comments, blank lines, hosts format, URLs), and what it can't read
- [x] Contract test: `blocklist-repository.contract.test.ts`, the fake and D1
- [x] Integration test (B9, B10): the jobs Worker runs the import on `30 2 * * *` with `fetch` stubbed, and not on `0 3 * * *`

**To-do:**

- [x] The decision record (Proposed) and its README line
- [x] `blocklist_entries` and `blocklist_imports`: schema, migration, queries
- [x] `BlocklistFeeds`, `BlocklistRepository`, their adapters and fakes; `ImportBlocklist`; registration in the jobs container
- [x] `scheduled` runs the import on its own cron; the cron itself stays out of `wrangler.jobs.jsonc`, with a comment pointing at `docs/LAUNCH.md`
- [x] `docs/LAUNCH.md`: switch to Workers Paid; add `30 2 * * *` to the jobs Worker's crons; after the first night, check the import's log lines and the row counts. Link it from `docs/DEPLOYMENT.md`
- [x] [LOCAL_DEVELOPMENT.md](../../../docs/LOCAL_DEVELOPMENT.md): fire the import with `curl "http://localhost:<port>/__scheduled?cron=30+2+*+*+*"`

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] By hand on `bun run dev:jobs`: firing the import fills the local D1 from the real feeds, and a second run writes almost nothing.

## Phase 2: Refuse unsafe destinations on create and edit

**Description:** The rules, the check in create and edit, the error in the form, the policies and the docs that still name Google.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B6, B8): `CreateShortLink` and `EditShortLink` with `InMemoryDestinationChecker`: listed, clean; which edits check; `checked_at`; the log lines
- [x] Unit tests (B2, B3): the matching rules: a domain and its subdomains, a URL and its path prefix, the allowlist
- [x] Unit tests (B4): `parseDestination` refuses IP addresses (v4 and v6) and other shorteners
- [x] Contract test (B2, B3): `destination-checker.contract.test.ts`, the fake and D1
- [x] Component test (B5): the paste field and the full form show `unsafe-destination`, `ip-address` and `other-shortener` under the destination

**To-do:**

- [x] `DestinationChecker`, its adapters, registration in the app's container
- [x] `checked_at`: schema, migration, queries
- [x] The rules in `destination.ts` and the matching function in `domain/`; the messages
- [x] Privacy policy §5: remove Google as a processor and from the transfers sentence; say that destinations are compared with public lists of dangerous addresses on our own servers, and sent to no one
- [x] Terms §4: the check uses public lists and simple rules; a link whose destination becomes dangerous can be blocked (plan 09)
- [x] [MVP.md](../../../docs/MVP.md) and [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md): the open-blocklists check instead of Google; [FOLLOW_UPS.md](../../../docs/FOLLOW_UPS.md): a paid feed (Spamhaus) instead of Web Risk if KODE becomes a business, lookalike domains, an appeal flow
- [x] The _Blocklist_ and _Unsafe destination_ entries in [docs/GLOSSARY.md](../../../docs/GLOSSARY.md), and the rules in the _Destination_ entry

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] By hand on `bun run dev` after importing locally: a domain from CERT Polska's list, a subdomain of it, an IP address and a `bit.ly` link are refused; a `github.io` page that isn't listed is accepted.

## Next step

Phase 2 is built and its checks pass; one item stays open, its by-hand check on `bun run dev` after importing locally (see its **Verify**). Tick it, mark the title ✅, then tick plan 07 on the board. Run `/deliver` to open phase 2's pull request.
