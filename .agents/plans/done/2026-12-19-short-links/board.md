# Board: E2 · Short links

Epic #15. Brief: [brief.md](brief.md).

No board-wide autopilot marker: plans 02, 04, 08 and 09 carry their own `**Autopilot:** on`, which plan 01 teaches the factory to read. Start each autopilot stretch by hand (`workflow_dispatch`) after the attended plan before it merges: a merge of a pull request not labelled `factory` starts nothing.

The order changed in the audit (2026-12-10): the report page moved before the redirect Worker, so the paused and blocked pages link to a working `/salatu`. The brief's Execution order is the one from planning.

## Plans

1. [x] `01-per-plan-autopilot.plan.md` — the factory runs a board's plans that carry their own marker, and leaves the others to a session (depends on: —) | chore/per-plan-autopilot-phase-1
2. [x] `02-short-link-codes.plan.md` — random and chosen short-link codes, and the reserved codes, as pure domain (#16) (depends on: #1) | feat/short-link-codes-phase-1
3. [x] `03-short-link-core.plan.md` — the short link aggregate and its use cases, D1 and KV, the first domain event, and the account's data (#17) (depends on: #2) | feat/short-link-core-phase-4
4. [x] `04-report-page.plan.md` — `kode.eus/salatu` and abuse reports, and annexes in decision records put to use (#22) (depends on: #3) | feat/report-page-phase-1
5. [x] `05-redirect-worker.plan.md` — the redirect Worker on `/k/*` and `/q/*` in both cases, and the paused-link page (#18) (depends on: #3, #4) | feat/redirect-worker-phase-2
6. [x] `06-links-dashboard.plan.md` — Laburdurak and QR kodeak in the dashboard, and the 404 page, on the drafted design (#17) (depends on: #5) | feat/links-dashboard-phase-3
7. [x] `07-open-blocklists.plan.md` — destinations checked against open blocklists, imported nightly, and simple rules on create and edit; Google Safe Browsing dropped on 2026-12-19 (#19) (depends on: #6) | feat/open-blocklists-phase-2
8. [x] `08-rate-limits.plan.md` — 50 new links a day and 1,000 in all per account (#21) (depends on: #7) | feat/rate-limits-phase-1
9. [x] `09-recheck.plan.md` — a nightly re-check against the blocklist, the blocked state and its page (#20) (depends on: #7) | feat/recheck-phase-1
10. [x] `10-copy-review.plan.md` — the user reviews every text of the epic; closes #15 (depends on: #8, #9) | chore/copy-review-phase-1
