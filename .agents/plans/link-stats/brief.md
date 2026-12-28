<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: E5 · Link stats

## Description

Count visits to short links and dynamic QR codes without cookies, and show each link's stats on its Estatistikak tab and its total on the cards. The bio page side of the epic waits for E4, but this board settles how a bio page button will be counted, because that decides the kinds of hit the stats keep.

## Sources

- Epic: #36 — E5 · Stats (milestone MVP). Issues: #37 event write, #38 bot filtering, #39 scheduled job, #40 stats view per link, #42 retention job. Out of this board: #41 (stats per bio page) and #163 (the overview in the main menu's Estatistikak section).
- Docs: [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md), [MVP.md: Stats](../../../docs/MVP.md#stats), [ARCHITECTURE.md: Stats pipeline](../../../docs/ARCHITECTURE.md#stats-pipeline), decisions [0005](../../../docs/decisions/0005-cookie-free-stats.md), [0006](../../../docs/decisions/0006-redirect-worker.md), [0007](../../../docs/decisions/0007-analytics-engine-stats.md), [0013](../../../docs/decisions/0013-stats-totals-shape.md), [0024](../../../docs/decisions/0024-jobs-worker.md), [0031](../../../docs/decisions/0031-data-across-slices.md).
- Research: [stats-pipeline-analytics-engine-vs-queues.md](../../../docs/research/stats-pipeline-analytics-engine-vs-queues.md).
- Cloudflare: [Analytics SQL Workers binding](https://developers.cloudflare.com/analytics/sql-api/workers-binding/), [Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/).

## Execution order

1. Record hits — the decisions, then the redirect Worker writes each visit.
2. Totals in D1 — the roll-up job, deletion and retention. Reads what 1 writes.
3. A link's stats — the tab and the cards. Reads what 2 stores, and needs an approved design.
4. Live view — the last 30 minutes. The easiest part to postpone.

## Decisions agreed while planning

- **D1.** A bio page button's link is the destination's real URL, so hovering or copying shows where it leads. A script counts the click with a background request, as a new kind of hit, `button`. A visitor without JavaScript, or with a strict blocker, still arrives but isn't counted.
- **D2.** An owner can switch a whole page, not one button, to `/k/` addresses, which count more clicks. The page then sends no background request, so nothing is counted twice, and those visits are `click` hits. Click-through counts both kinds. E4 builds both modes, the default first.
- **D3.** A button stays a short link internally, so it keeps the destination checks and the same totals.
- **D4.** Stats are a slice of their own, `src/stats/`, with no foreign key to another slice's tables.
- **D5.** KODE stays on the free plan until the MVP is finished. The roll-up job is built and tested, but its cron joins on launch day with the Workers Paid plan, as the blocklist import's does. Until then hits are recorded and the totals stay empty.
- **D6.** The daily salt expires at the end of its day, as the published privacy policy promises.
- **D7.** Link cards show all visits, clicks and scans together ("Bisitak"); QR kodeak cards show scans only.
- **D8.** The Estatistikak tab is designed, and the design approved by the user, before plan 03 starts.
- **D9.** Plans 01 and 02 run on autopilot, with a sign-off on the decision record. Plans 03 and 04 run in sessions.
