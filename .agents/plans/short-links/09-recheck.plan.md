<!-- Board: ./board.md -->

# Plan: Periodic re-check and blocked links

**Issue:** #20 (epic #15)

**Autopilot:** on

## Goal

A destination that becomes dangerous after it was checked gets caught: each night, right after the blocklist import (plan 07), the jobs Worker re-checks the links not checked since the last import against the local blocklist and blocks the listed ones. It runs on the import's cron, so like the import it starts only at launch (`docs/LAUNCH.md`). A blocked link stops redirecting, its owner sees why, and only a clean destination unblocks it.

## Behaviour

- **B1.** Each night, after the import, the job checks up to 5,000 links whose `checked_at` is empty or older than the latest import, oldest first (never checked first), in batches of 500 to the checker. — _proved by:_ `recheck-destinations.acceptance.test.ts` (blocks the listed links…; checks the links in batches…); `blocklist-import.integration.test.ts` (re-checks the links after the import…)
- **B2.** A listed link becomes `blocked`: its redirect entry says `blocked` and `checked_at` is set; a clean one gets `checked_at` only. — _proved by:_ `recheck-destinations.acceptance.test.ts` (blocks the listed links, records the check of the clean ones…)
- **B3.** When the import failed for every feed, or no import has ever run, the re-check does nothing and its line says `no-blocklist`; the next night tries again. — _proved by:_ `recheck-destinations.acceptance.test.ts` (does nothing, and says so, when no import has ever run; …when every feed failed tonight…)
- **B4.** The redirect Worker answers a blocked link with `302` to `https://kode.eus/esteka-blokeatuta`, a site page in Basque saying the link was blocked for safety, with a link to `kode.eus` and "Salatu esteka hau" to `/salatu?k=<code>`. — _proved by:_ `redirect.test.ts` (sends a blocked link to its page on the site…); `resolve-redirect.acceptance.test.ts` (answers a blocked link as blocked…); `blocked-link.test.tsx`
- **B5.** In the dashboard a blocked link shows "Blokeatuta" with a notice saying why and that changing its destination to a safe one unblocks it; it can't be paused or resumed. — _proved by:_ `short-link-card.test.tsx` (shows a blocked link as Blokeatuta…); `link-page-view.test.tsx` (says why a blocked link is blocked…); `link-status-group.test.tsx` (has no switch for a blocked link…); `pause-short-link.acceptance.test.ts` and `resume-short-link.acceptance.test.ts` (answers blocked for a blocked link…)
- **B6.** Editing a blocked link checks the new final address: clean, and the link becomes active; listed, and it stays blocked with the `unsafe-destination` error. — _proved by:_ `edit-short-link-blocked.acceptance.test.ts` (unblocks a blocked link whose new destination is clean…; keeps a blocked link blocked when its new destination is listed…)
- **B7.** The job's log line holds the counts (checked, blocked), never an address or a code. — _proved by:_ `recheck-destinations.acceptance.test.ts` (logs the counts it checked and blocked, never an address or a code)
- **B8.** The export shows `blocked` as the link's status. — _proved by:_ `export-short-link-data.acceptance.test.ts` (shows a blocked link's status as blocked)

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Re-check, Paused, unknown, deleted).
- [0024](../../../docs/decisions/0024-jobs-worker.md); the open blocklists record (plan 07).
- Design: the blocked state isn't drawn; it follows `EstekaEtenda` for the public page and the `Notice` component for the dashboard.

### Key files

| Area      | Files                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jobs      | [workers/jobs.ts](../../../workers/jobs.ts) (the import's cron, plan 07), [wrangler.jobs.jsonc](../../../wrangler.jobs.jsonc)                                           |
| Slice     | `src/short-links/domain/short-link.ts` (statuses), `src/short-links/application/` (`DestinationChecker`, plan 07; `EditShortLink`, `PauseShortLink`, `ResumeShortLink`) |
| Redirect  | `workers/redirect.ts`, `src/short-links/application/resolve-redirect.ts` (plan 05)                                                                                      |
| Site page | [src/shared/routing/pages.ts](../../../src/shared/routing/pages.ts), `src/app/esteka-etenda/` (plan 05)                                                                 |
| UI        | `src/short-links/infrastructure/ui/` (plan 06)                                                                                                                          |

### Contracts

- **`ShortLinkStatus`** gains `blocked`; `ShortLink.block()` and an edit that clears it; `pause`/`resume` on a blocked link answer `blocked`.
- **Use case** `RecheckDestinations` (a command, `short-links.recheck_destinations`), registered in the jobs container, run on the import's cron after `ImportBlocklist`, input `{ limit: 5000, batchSize: 500 }`.
- **Repository:** `findDueForCheck(before, limit)`, with `before` the latest import's time from `BlocklistRepository` (plan 07).
- **Site page:** `{ id: "blocked-link", eu: "esteka-blokeatuta", es: "enlace-bloqueado", en: "blocked-link" }`.
- **Glossary:** the Short link entry's statuses gain `blocked` (_Blokeatuta_).

### Dependencies

- Plan 07 (the checker and `checked_at`), plan 05 (the redirect Worker), plan 06 (the UI).

## Open questions and risks

| #   | Question or risk                                             | Source   | Affects | Status                                                                                               |
| --- | ------------------------------------------------------------ | -------- | ------- | ---------------------------------------------------------------------------------------------------- |
| 1   | 5,000 a night; past that, some links wait more than a night. | Revision | Phase 1 | Resolved: accepted for the MVP; the check is a local D1 lookup, so the limit is a constant away      |
| 2   | Safe Browsing's v4/v5 choice and quota.                      | Plan 07  | —       | Resolved: Safe Browsing dropped on 2026-12-19; plan 07 checks against open blocklists, with no quota |
| 3   | The blocked page and notice aren't drawn.                    | Planning | Phase 1 | Resolved: the phase follows the paused page and `Notice`, and asks for a sign-off                    |

## Phase 1: Re-check destinations each night and block listed links ✅

**Description:** The blocked state end to end: the job, the redirect, the public page and the dashboard.

> Sign-off: the blocked page on `kode.eus/esteka-blokeatuta` and the blocked link in the dashboard (list card and link page), at 390 px and 1440 px.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B2, B3, B7): `RecheckDestinations` with the fakes and a `FixedClock`
- [x] Acceptance test (B5, B6): `EditShortLink`, `PauseShortLink`, `ResumeShortLink` on a blocked link
- [x] Acceptance test (B4): `ResolveRedirect` for a blocked entry; unit test of the Worker's answer
- [x] Integration test (B1): the jobs Worker runs the re-check on a local D1 and KV
- [x] Component test (B4, B5): the blocked page; the card and header with "Blokeatuta" and the notice
- [x] Acceptance test (B8): the export

**To-do:**

- [x] `blocked` in the domain, the KV entry and the queries; `findDueForCheck`
- [x] `RecheckDestinations` in [workers/jobs.ts](../../../workers/jobs.ts), after `ImportBlocklist` on the import's cron; the re-check added to `docs/LAUNCH.md`'s item for that cron
- [x] The `esteka-blokeatuta` page and its slug; the messages
- [x] Update the Short link entry in [docs/GLOSSARY.md](../../../docs/GLOSSARY.md)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] With `run-app`: screenshots for the sign-off.

## Next step

Plan 09 is done. Next on the board: plan 10, the copy review (`/execute-plan .agents/plans/short-links`).
