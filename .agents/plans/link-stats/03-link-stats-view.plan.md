<!-- Board: ./board.md -->

# Plan: Show a link's stats

**Issue:** #40 (epic #36)

## Goal

Replace the "laster" parts with real numbers: a link's Estatistikak tab, the visits on the link cards and the scans on the QR kodeak cards.

## Behaviour

- **B1.** Only a link's owner sees its stats; another account's code, or an unknown one, gives the 404 page. — _proved by:_
- **B2.** The tab shows visits over time and splits them into clicks and scans, for the period chosen: 7 days, 30 days (the default) or 12 months, with a bar per day, or per month over 12 months. — _proved by:_
- **B3.** Visitors are shown per day, and no figure adds them up over several days: the main number and the 12-month bars are daily averages. — _proved by:_
- **B4.** A link card shows all its visits; a QR kodeak card shows its scans. — _proved by:_
- **B5.** A link with no totals shows the empty state, and its card shows 0. — _proved by:_
- **B6.** Breakdowns cover country, region, language, device, browser, operating system, in-app browser, referrer and campaign. — _proved by:_
- **B7.** A region or language with fewer than 5 visits in the period is added to "Other", and nothing on the page reveals which it was. — _proved by:_
- **B8.** Visits by hour of day and day of week use the Basque Country's time, on the days the clocks change too; with the hours of the last 24, they are the only figures that do. — _proved by:_
- **B9.** Every chart's numbers are also available as text to a screen reader. — _proved by:_
- **B10.** Visits and visitors over time use the same UTC days, so no day shows more visitors than visits. — _proved by:_
- **B11.** Whatever the period, the tab shows the visits of the last 24 hours, a bar per hour, with their clicks and scans and the time the totals were last updated. It changes when the page loads, not by itself. — _proved by:_
- **B12.** A link with totals but no visits in the last 24 hours says so there. — _proved by:_

## Context

### Sources

- [brief.md](brief.md) (D7, D8); issue #40; [STATS_PRIVACY.md: What the dashboard shows](../../../docs/STATS_PRIVACY.md#what-the-dashboard-shows); [0013](../../../docs/decisions/0013-stats-totals-shape.md); [0032](../../../docs/decisions/0032-design-system-from-code.md).

### Key files

| Area      | Files                                                                                                                                                                                                                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tab       | [estatistikak/page.tsx](<../../../src/app/dashboard/(signed-in)/laburdurak/[code]/estatistikak/page.tsx>), [link-tab-views.tsx](../../../src/short-links/infrastructure/ui/link-tab-views.tsx) (`LinkStatsView`, `LinkTabView`), [link.ts](<../../../src/app/dashboard/(signed-in)/laburdurak/[code]/link.ts>) (`ownedLink`) |
| Cards     | [short-link-card-meta.tsx](../../../src/short-links/infrastructure/ui/short-link-card-meta.tsx), [qr-code-card.tsx](../../../src/qr-code/infrastructure/ui/qr-code-card.tsx)                                                                                                                                                 |
| View      | [short-link-view.ts](../../../src/short-links/application/short-link-view.ts) (`ShortLinkView`)                                                                                                                                                                                                                              |
| Time zone | [dates.ts](../../../src/shared/i18n/dates.ts) (`TIME_ZONE`)                                                                                                                                                                                                                                                                  |

### Contracts

- **Queries** in `src/stats/application/`, each filtered by `account_id`: `GetLinkStats` (a link and a period; the last 24 hours come from the hourly totals, and the time they were updated from `stats_roll_up`) and `CountHits` (up to a page of links, from the daily totals, so a card costs few rows).
- **`ShortLinkView`** gains `id`, which the stats are kept by. Ripple: `shortLinkViewOf`, and the tests that build a view.
- **Slices:** the pages in `src/app/` join the two slices; short-links and qr-code take the counts as props.
- **Copy:** new `dashboard_link_stats_…` messages; `dashboard_links_clicks` ("Klikak:") gives way to "Bisitak:"; `dashboard_qr_codes_scans_soon`, the two `dashboard_link_stats_soon_…` messages and any unused "laster" component go.
- **Content Security Policy:** unchanged; the charts are our own HTML and CSS bars, with no library.

### Design

Approved on 2027-01-01, on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>: `LaburduraEstatistikakDatuekin` (desktop), `LaburduraEstatistikakMugikorra` (phone) and `LaburduraEstatistikak` (the empty state), with the rules in the note beside them. Clicks are `violet`, scans `butter` and everything else `lilac`, always with the `ink` outline, which gives the pale fills their contrast.

## Open questions and risks

| #   | Question or risk                                                                              | Source   | Affects | Status                                                                             |
| --- | --------------------------------------------------------------------------------------------- | -------- | ------- | ---------------------------------------------------------------------------------- |
| 1   | The tab's design.                                                                             | D8       | Phase 1 | Resolved: approved, see Design                                                     |
| 2   | Which periods can be chosen.                                                                  | Planning | Phase 1 | Resolved: 7 days, 30 days, 12 months                                               |
| 3   | A chart library or our own.                                                                   | Planning | Phase 1 | Resolved: our own, plain bars are the easy option                                  |
| 4   | Until launch the roll-up is off, so production shows the empty state even for a visited link. | D5       | Phase 1 | Resolved: accepted; check with the sample data LOCAL_DEVELOPMENT.md describes      |
| 5   | The last 30 minutes would be empty for most links.                                            | Design   | Phase 1 | Resolved: the last 24 hours instead, from the hourly totals, so plan 04 is removed |

## Phase 1: Show visits and visitors over time

> Design: `LaburduraEstatistikakDatuekin`, `LaburduraEstatistikakMugikorra` and `LaburduraEstatistikak` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>, down to the day-by-day card
> Sign-off: the tab with and without data, and both kinds of card, at 390 px and 1440 px; the new Basque texts

**Description:** The main numbers on the tab and the cards.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B1, B2, B3, B5, B10, B11, B12): `GetLinkStats`, with a fixed clock
- [ ] Acceptance test (B4, B5): `CountHits`
- [ ] Contract test: the new reads of `HitTotalsRepository`, against the fake and a local D1
- [ ] Component test (B2, B3, B5, B9, B11, B12): the tab; (B4) both cards

**To-do:**

- [ ] Add the two queries and register them in the dashboard's container
- [ ] Add `id` to `ShortLinkView`
- [ ] Build the tab from the design, with any new shared component in `design-system/` too
- [ ] Put the counts on the cards and remove the "laster" copy

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`)
- [ ] With `run-app` and sample data: the screens of the sign-off

## Phase 2: Show where visits come from and when

> Design: `LaburduraEstatistikakDatuekin` and `LaburduraEstatistikakMugikorra` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>, from "Nondik etorri diren" down
> Sign-off: the breakdowns and the hour and day charts, at 390 px and 1440 px; the new Basque texts

**Description:** The breakdowns, the hour of day and the day of week.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B6, B7): `GetLinkStats` with breakdowns, a small value included
- [ ] Unit test (B7): folding small values into "Other"; (B8) hours and days across both clock changes
- [ ] Component test (B6, B7, B9): the breakdowns

**To-do:**

- [ ] Merge the JSON maps over the period, and fold small values before they leave the use case
- [ ] Group referrers (Instagram, TikTok, WhatsApp, direct, other) in the UI, as STATS_PRIVACY.md says
- [ ] Name countries, regions and languages in Basque
- [ ] End the last commit with `Closes #40`; #36 stays open for #37, #41 and #163

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`)
- [ ] With `run-app` and sample data: the screens of the sign-off

## Next step

Phase 1, once plan 02 is done. Run `/execute-plan .agents/plans/link-stats`.
