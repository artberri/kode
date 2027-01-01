<!-- Board: ./board.md -->

# Plan: Show the last 30 minutes

**Removed on 2027-01-01, don't execute:** plan 03 shows the last 24 hours instead, from the hourly totals. Kept for reference.

**Issue:** #40 (epic #36)

## Goal

Let an owner see that a link is being visited right now: the visits of the last 30 minutes on its Estatistikak tab.

## Behaviour

- **B1.** The tab shows the visits of the last 30 minutes, clicks and scans apart, without bots, and says when they were last updated. — _proved by:_
- **B2.** With no visits in that time, it says so. — _proved by:_
- **B3.** The live view shows no breakdown, so a single visitor can't be singled out. — _proved by:_
- **B4.** The fine totals behind it are kept for a day at most, and go with their link and account. — _proved by:_

## Context

### Sources

- [brief.md](brief.md); issue #40; [0013](../../../docs/decisions/0013-stats-totals-shape.md), which leaves the finer buckets to this plan.

### Contracts

- **D1:** `stats_recent`, five-minute buckets per link and kind with `hits` only, in a migration of its own and by the conventions of plan 02's tables.
- **Use cases:** `RollUpHits` also replaces the recent buckets; plan 02's deletions also cover the new table; a query `GetRecentHits`, filtered by `account_id`.
- **Freshness:** the numbers are as old as the last run plus Analytics Engine's delay, so the copy never says "now".

## Open questions and risks

| #   | Question or risk                                                                | Source   | Affects | Status                       |
| --- | ------------------------------------------------------------------------------- | -------- | ------- | ---------------------------- |
| 1   | Whether the page refreshes by itself. Recommended: no, it updates when loaded.  | Planning | Phase 1 | Open: settle with the design |
| 2   | The live view stays empty in production until the roll-up starts on launch day. | D5       | Phase 1 | Resolved: accepted           |

## Phase 1: Show recent visits on the tab

> Design: to be added once approved, with plan 03's
> Sign-off: the live view with and without visits, at 390 px and 1440 px; the new Basque texts

**Description:** The finer totals and the part of the tab that shows them, in one increment.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B1, B2, B3): `GetRecentHits`
- [ ] Acceptance test (B1, B4): `RollUpHits` and the deletions, with the recent buckets
- [ ] Contract test: the repository's new methods, against the fake and a local D1
- [ ] Component test (B1, B2): the live view

**To-do:**

- [ ] Add the table and its migration
- [ ] Extend the roll-up, the deletions and the reconciliation
- [ ] Build the view from the design
- [ ] End the last commit with `Closes #40`; #36 stays open for #37, #41 and #163

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`)
- [ ] With `run-app` and sample data: the screens of the sign-off

## Next step

Phase 1, once plan 03 is done. Run `/execute-plan .agents/plans/link-stats`.
