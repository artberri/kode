<!-- Board: ./board.md -->

# Plan: Periodic re-check and blocked links

**Issue:** #20 (epic #15)

**Autopilot:** on

## Goal

A destination that becomes dangerous after it was checked gets caught: each day the jobs Worker re-checks the links not checked in the last 7 days against Safe Browsing and blocks the listed ones. A blocked link stops redirecting, its owner sees why, and only a clean destination unblocks it.

## Behaviour

- **B1.** Each night the job checks up to 500 links whose `checked_at` is empty or older than 7 days, oldest first (never checked first), in one call to the checker. — _proved by:_
- **B2.** A listed link becomes `blocked`: its redirect entry says `blocked` and `checked_at` is set; a clean one gets `checked_at` only. — _proved by:_
- **B3.** When the checker is unavailable, nothing changes and the job's line says `check-unavailable`; the next night tries again. — _proved by:_
- **B4.** The redirect Worker answers a blocked link with `302` to `https://kode.eus/esteka-blokeatuta`, a site page in Basque saying the link was blocked for safety, with a link to `kode.eus` and "Salatu esteka hau" to `/salatu?k=<code>`. — _proved by:_
- **B5.** In the dashboard a blocked link shows "Blokeatuta" with a notice saying why and that changing its destination to a safe one unblocks it; it can't be paused or resumed. — _proved by:_
- **B6.** Editing a blocked link checks the new final address: clean, and the link becomes active; listed, and it stays blocked with the `unsafe-destination` error. — _proved by:_
- **B7.** The job's log line holds the counts (checked, blocked), never an address or a code. — _proved by:_
- **B8.** The export shows `blocked` as the link's status. — _proved by:_

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Re-check, Paused, unknown, deleted).
- [0024](../../../docs/decisions/0024-jobs-worker.md); the Safe Browsing record (plan 07).
- Design: the blocked state isn't drawn; it follows `EstekaEtenda` for the public page and the `Notice` component for the dashboard.

### Key files

| Area      | Files                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jobs      | [workers/jobs.ts](../../../workers/jobs.ts), [wrangler.jobs.jsonc](../../../wrangler.jobs.jsonc) (needs `SAFE_BROWSING_API_KEY` in its `secrets.required`)              |
| Slice     | `src/short-links/domain/short-link.ts` (statuses), `src/short-links/application/` (`DestinationChecker`, plan 07; `EditShortLink`, `PauseShortLink`, `ResumeShortLink`) |
| Redirect  | `workers/redirect.ts`, `src/short-links/application/resolve-redirect.ts` (plan 05)                                                                                      |
| Site page | [src/shared/routing/pages.ts](../../../src/shared/routing/pages.ts), `src/app/esteka-etenda/` (plan 05)                                                                 |
| UI        | `src/short-links/infrastructure/ui/` (plan 06)                                                                                                                          |

### Contracts

- **`ShortLinkStatus`** gains `blocked`; `ShortLink.block()` and an edit that clears it; `pause`/`resume` on a blocked link answer `blocked`.
- **Use case** `RecheckDestinations` (a command, `short-links.recheck_destinations`), registered in the jobs container, input `{ batchSize: 500, olderThanDays: 7 }`.
- **Repository:** `findDueForCheck(before, limit)`.
- **Site page:** `{ id: "blocked-link", eu: "esteka-blokeatuta", es: "enlace-bloqueado", en: "blocked-link" }`.
- **Glossary:** the Short link entry's statuses gain `blocked` (_Blokeatuta_).

### Dependencies

- Plan 07 (the checker and `checked_at`), plan 05 (the redirect Worker), plan 06 (the UI).

## Open questions and risks

| #   | Question or risk                                                                 | Source   | Affects | Status                                                                                                       |
| --- | -------------------------------------------------------------------------------- | -------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| 1   | 500 a night covers 3,500 links a week; past that, links wait longer than 7 days. | Planning | Phase 1 | Resolved: accepted for the MVP; the record of plan 07 notes the limit, and a second batch is a constant away |
| 2   | Safe Browsing's v4/v5 choice and quota.                                          | Plan 07  | Phase 1 | Resolved: plan 07 settles them before this plan runs                                                         |
| 3   | The blocked page and notice aren't drawn.                                        | Planning | Phase 1 | Resolved: the phase follows the paused page and `Notice`, and asks for a sign-off                            |

## Phase 1: Re-check destinations each night and block listed links

**Description:** The blocked state end to end: the job, the redirect, the public page and the dashboard.

> Sign-off: the blocked page on `kode.eus/esteka-blokeatuta` and the blocked link in the dashboard (list card and link page), at 390 px and 1440 px.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B1, B2, B3, B7): `RecheckDestinations` with the fakes and a `FixedClock`
- [ ] Acceptance test (B5, B6): `EditShortLink`, `PauseShortLink`, `ResumeShortLink` on a blocked link
- [ ] Acceptance test (B4): `ResolveRedirect` for a blocked entry; unit test of the Worker's answer
- [ ] Integration test (B1): the jobs Worker runs the re-check on a local D1 and KV
- [ ] Component test (B4, B5): the blocked page; the card and header with "Blokeatuta" and the notice
- [ ] Acceptance test (B8): the export

**To-do:**

- [ ] `blocked` in the domain, the KV entry and the queries; `findDueForCheck`
- [ ] `RecheckDestinations` in [workers/jobs.ts](../../../workers/jobs.ts), its bindings and `SAFE_BROWSING_API_KEY` for `kode-jobs`; `bun run cf-typegen`
- [ ] The `esteka-blokeatuta` page and its slug; the messages
- [ ] Update the Short link entry in [docs/GLOSSARY.md](../../../docs/GLOSSARY.md)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] With `run-app`: screenshots for the sign-off.

## Next step

Phase 1: the blocked state and the nightly job. Run `/execute-plan .agents/plans/short-links`, or let the factory run it.
