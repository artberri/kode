<!-- Board: ./board.md -->

# Plan: Keep the totals in D1

**Issue:** #39, #42 (epic #36)

**Autopilot:** on

## Goal

Turn the recorded hits into hourly and daily totals in D1 that a repeated or missed run can't get wrong, and delete them with their link, their account or after 25 months. The roll-up ships switched off until launch day.

## Behaviour

- **B1.** A run replaces the totals of the hours and days it covers; running it twice gives the same totals. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "gives the same totals when it runs twice" and the contract test "replaces the row of a link, hour and kind"
- **B2.** Bots are in no total. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "leaves bots out of every total", and `analytics-engine-hit-totals-source.test.ts`, "leaves bots out in every query"
- **B3.** A day's visitors are its distinct visitor hashes, per kind and for the whole link: someone who clicks and scans on one day is one visitor of the link. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "counts a visitor who clicks and scans on one day once for the link"
- **B4.** A run starts from where the last one that worked ended, minus the last three hours, and covers at most one day of hits, so after a pause the next runs catch up. The first run starts at the first whole UTC day Analytics Engine still holds. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "starts three hours before…", "covers at most a day…" and "starts the first run at the first whole UTC day…"
- **B5.** When reading the hits fails, no total changes and the next run covers the same time. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "changes nothing when reading fails…"
- **B6.** Hits on a link that no longer exists are not totalled. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "leaves out the hits of a link that no longer exists"
- **B7.** Deleting a link deletes its totals, and deleting an account deletes the totals of all its links; both are safe to run twice. — _proved by:_ `src/stats/application/__tests__/delete-stats.acceptance.test.ts`, "deletes the hourly and daily totals of the link…", "deletes the totals of every link of the account…" and both "is safe to run twice"; `workers/__tests__/stats-deletion.integration.test.ts`
- **B8.** The nightly run deletes the totals of links that no longer exist. It checks the links in batches, within a budget per run, and the next night goes on from where it stopped, so it never reads a whole table. — _proved by:_ `src/stats/application/__tests__/delete-orphaned-stats.acceptance.test.ts`, "checks at most its budget of batches…"; `workers/__tests__/stats-reconciliation.test.ts`, "checks a night's budget of links…"
- **B9.** The nightly run deletes totals older than 25 months. — _proved by:_ `src/stats/application/__tests__/delete-old-stats.acceptance.test.ts`, "deletes totals older than 25 months…"
- **B10.** The daily totals of every UTC day a run touches are counted again over that whole day, never over the part the run covers, so a day's visitors are never replaced by a partial count. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "counts a touched day again over the whole day…"
- **B11.** Each breakdown keeps its 100 commonest values per hour, link and kind, and adds the rest up as "Other", so invented campaigns or referrers can't grow a row without limit. — _proved by:_ `src/stats/application/__tests__/roll-up-hits.acceptance.test.ts`, "keeps the 100 commonest values of a breakdown…"

## Context

### Sources

- [brief.md](brief.md) (D4, D5); decisions [0007](../../../docs/decisions/0007-analytics-engine-stats.md) and [0013](../../../docs/decisions/0013-stats-totals-shape.md), as plan 01 amends them, [0024](../../../docs/decisions/0024-jobs-worker.md), [0028](../../../docs/decisions/0028-reylo-d1.md), [0031](../../../docs/decisions/0031-data-across-slices.md); [LAUNCH.md](../../../docs/LAUNCH.md).
- [Analytics SQL Workers binding](https://developers.cloudflare.com/analytics/sql-api/workers-binding/): read it, and the pages it links, before writing the query.

### Key files

| Area               | Files                                                                                                                                                                                                                                                                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jobs Worker        | [workers/jobs.ts](../../../workers/jobs.ts), [workers/jobs-crons.ts](../../../workers/jobs-crons.ts) (`BLOCKLIST_CRON`), [workers/jobs-container.ts](../../../workers/jobs-container.ts), [workers/qr-design-reconciliation.ts](../../../workers/qr-design-reconciliation.ts), [wrangler.jobs.jsonc](../../../wrangler.jobs.jsonc) |
| Events             | [domain-event.ts](../../../src/shared/events/domain/domain-event.ts) (`ShortLinkDeleted`), [delete-short-link.ts](../../../src/short-links/application/delete-short-link.ts), [events.ts](../../../src/app/dashboard/events.ts)                                                                                                    |
| Patterns to follow | [delete-account-qr-designs.ts](../../../src/qr-code/application/delete-account-qr-designs.ts), [d1-link-qr-design-repository.ts](../../../src/qr-code/infrastructure/d1-link-qr-design-repository.ts), [register-qr-code.ts](../../../src/qr-code/infrastructure/register-qr-code.ts)                                              |
| Storage            | [reylo/schema.sql](../../../reylo/schema.sql), `reylo/migrations/`, `src/stats/infrastructure/queries/` (new)                                                                                                                                                                                                                      |

### Terms

- **Hit totals** (new): a link's stored counts for one hour or one UTC day and one kind of hit, the hour's with its breakdowns. Code: `HitTotals`. Basque: none. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Daily visitor** (moved from Planned terms): one person counted once per day on one short link or bio page, never summed over days. Code: the `visitors` of the daily totals. Basque: _Bisitari bakarra_. Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **D1,** in one migration made by `bun run db:generate`, with the ids, timestamps and conventions of 0028:
    - `stats_hourly`: `account_id`, `short_link_id`, `bio_page_id`, `hour_ms`, `kind`, `hits`, and one JSON map per breakdown field.
    - `stats_daily`: `account_id`, `short_link_id`, `bio_page_id`, `day_ms`, `kind` (or `all`), `hits`, `visitors`.
    - In both, exactly one target is set (a `CHECK`), each target has a partial unique index with the bucket and kind, `account_id` is indexed, and there is no foreign key. `bio_page_id` stays empty until E4: adding it later would rebuild the tables for the `CHECK`.
    - `stats_roll_up`: one row, with the time up to which hits are totalled and the last link id the nightly clean-up checked.
- **Ports:** `HitTotalsSource` (adapter over the binding), `HitTotalsRepository` (D1) and `LinkOwners`, which the jobs Worker implements over a new short-links query, `FindOwnersOfShortLinks` (ids in, the id and account of those that exist out). `ListShortLinkOwners` exists already and answers another question.
- **Use cases:** `RollUpHits`, `DeleteLinkStats` (on `short-link.deleted`), `DeleteAccountStats` (on `account.deleted`), `DeleteOldStats` and what the reconciliation needs.
- **`ShortLinkDeleted`** gains `shortLinkId`: today it carries only the code, and totals are kept by id. Ripple: `DeleteShortLink` and its test, and every test that builds the event.
- **Binding:** `ANALYTICS_SQL`, an `analytics` entry in `wrangler.jobs.jsonc`; no API token.
- **Cron:** `STATS_CRON`, `*/5 * * * *`, in `workers/jobs-crons.ts` and not in `wrangler.jobs.jsonc` until launch day.

## Open questions and risks

| #   | Question or risk                                                                                                                            | Source          | Affects | Status                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The binding is in beta.                                                                                                                     | Cloudflare docs | Phase 1 | Resolved: it sits behind `HitTotalsSource`; if it can't read the dataset, use the Analytics Engine SQL API over `fetch`, whose token then joins LAUNCH.md |
| 2   | Sampling: the binding weights `COUNT` and `SUM` by itself, while the older API needs `SUM(_sample_interval)`. Doing both would count twice. | Cloudflare docs | Phase 1 | Resolved: confirm it in the docs for the API in use, and say which in a comment beside the query                                                          |
| 3   | The query can't run locally.                                                                                                                | Research        | Phase 1 | Resolved: the adapter is tested on saved answers in the documented shape, and checked in production on launch day (LAUNCH.md)                             |
| 4   | The job outgrows the free plan's 10 ms of CPU.                                                                                              | 0007            | Launch  | Resolved: D5, it starts with Workers Paid                                                                                                                 |
| 5   | Hits older than three months at launch are lost.                                                                                            | Planning        | Launch  | Resolved: accepted, there is no real traffic yet                                                                                                          |
| 6   | Counting whole days again reads more hits per run.                                                                                          | Audit           | Phase 1 | Resolved: accepted, it is one or two days per run                                                                                                         |

## Phase 1: Roll the hits up into D1 ✅

**Description:** The tables and the job that fills them, off in production.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1 to B6, B10, B11): `RollUpHits`, with in-memory ports and a fixed clock, including a run that starts mid-day and one that crosses midnight UTC
- [x] Contract test: `HitTotalsRepository`, against the fake and a local D1, replacing a bucket included
- [x] Unit test: turning the source's rows into totals, over saved answers
- [x] Integration test: the jobs Worker runs the roll-up on `STATS_CRON` and on no other cron

**To-do:**

- [x] Change `reylo/schema.sql` and generate the migration
- [x] Add the ports, their fakes and adapters, and `RollUpHits`
- [x] Add `FindOwnersOfShortLinks` to short-links and wire `LinkOwners` in `workers/`
- [x] Add the binding, `STATS_CRON` and its branch in `workers/jobs.ts`; regenerate the types
- [x] Add a section to `docs/LAUNCH.md`: add the cron after switching to Workers Paid, watch the first runs catch up, compare a link's total with visits made by hand, and measure how long a visit takes to show
- [x] Say in `docs/LOCAL_DEVELOPMENT.md` how to fill the totals with sample data, which plan 03 needs
- [x] Write this phase's **Terms** to the glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`)
- [x] `wrangler.jobs.jsonc` still has only the daily cron

## Phase 2: Delete totals with their link, their account and their age ✅

**Description:** Totals go when what they describe goes. These jobs run in the daily cron, which is already on.

**Outside-in TDD checklist:**

- [x] Acceptance test (B7): `DeleteLinkStats` and `DeleteAccountStats`
- [x] Acceptance test (B9): `DeleteOldStats`, on both sides of 25 months
- [x] Worker test (B8): the reconciliation, with its budget, over two nights
- [x] Integration test (B7, B8): the daily run on a local D1

**To-do:**

- [x] Add `shortLinkId` to `ShortLinkDeleted` and publish it
- [x] Add the use cases and wire them in `src/app/dashboard/events.ts`
- [x] Add the reconciliation beside the other two, through `FindOwnersOfShortLinks`, and `DeleteOldStats` to `DAILY_JOBS`
- [x] Check the retention lines of `privacy.eu.mdx` still hold; the data export leaves stats out, as `AGENTS.md` says
- [x] Remove the condition "phase 2 is live" from the roll-up section of `docs/LAUNCH.md`
- [x] End the last commit with `Closes #39` and `Closes #42`

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`)

## Next step

Plan complete and ticked on the board. Run `/deliver`, then plan 03.
