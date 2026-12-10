<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: E2 · Short links

## Description

Build KODE's URL shortener: signed-in people create short links on `kode.eus/k/<code>` (and `/q/<code>` through a QR code), change where they lead at any time, pause and delete them, and manage them from the dashboard, with abuse protection from day one. Stats come later (E5) and dynamic QR designs with E3; E2 draws the whole tool and shows those parts as "laster" until their epic.

## Sources

- Epic: #15 — E2 · Short links (milestone MVP). Issues: #16 code generator, #17 create/edit/pause/delete (UI + API), #18 redirect handler, #19 Google Safe Browsing, #20 periodic re-check, #21 per-account rate limits, #22 report page `/salatu`.
- Docs: [MVP.md](../../../docs/MVP.md), [URLS.md](../../../docs/URLS.md), [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md), [FOLLOW_UPS.md](../../../docs/FOLLOW_UPS.md), decisions [0003](../../../docs/decisions/0003-url-structure.md), [0006](../../../docs/decisions/0006-redirect-worker.md), [0014](../../../docs/decisions/0014-unattended-plan-execution.md), [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md), [0021](../../../docs/decisions/0021-in-process-domain-events.md), [0022](../../../docs/decisions/0022-command-query-classes-and-diod.md), [0024](../../../docs/decisions/0024-jobs-worker.md), [0028](../../../docs/decisions/0028-reylo-d1.md).
- Design: the page designs canvas (<https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>), rows "Laburdurak · 1", "Laburdurak · 2", "QR kodeak eta orri publikoa" and "Laburdurak · mugikorra" (artboards `Laburdurak`, `LaburdurakHutsik`, `LaburdurakBerria`, `LaburdurakBerriaErroreak`, `LaburduraOrria`, `LaburduraQr`, `LaburduraEstatistikak`, `LaburduraEzabatu`, `QrKodeak`, `QrKodeaBerria`, `EstekaEtenda`, `LaburdurakMugikorra`, `ArbelaMugikorraGehiago`, `LaburduraMugikorra`), drafted while planning, with the user's changes.
- References the user shared while planning (labur.eus and Linktree screenshots): used for ideas only and not kept in this public repository.

## Execution order

1. Per-plan autopilot markers on a board — the factory can then run some plans of this board unattended and leave the rest to a session.
2. Short-link codes (autopilot) — pure domain, the first real factory run.
3. Short-link core — the aggregate, its use cases, D1 and KV, the first domain event and the account's data.
4. Redirect Worker — the route check first (0006), then redirects.
5. Links in the dashboard — the UI on the drafted design.
6. Google Safe Browsing — a third party, a secret the user provides.
7. Rate limits per account (autopilot).
8. Periodic re-check and the blocked state (autopilot, sign-off).
9. `/salatu` and abuse reports (autopilot, sign-off).
10. Copy review — the user checks every text of the epic.

## Decisions taken while planning

- **Autopilot split:** plans 2, 7, 8 and 9 run unattended; the rest in a session, because they set patterns (aggregate, KV sync, redirect), need checks a run can't do (route precedence, a real phone, p95), or need the user outside the code (the Safe Browsing key).
- **Domain:** `kode.eus` stays; no second domain. `/k/` for clicks and `/q/` for QR scans; people see and copy `/k/`.
- **No stats in E2:** the redirect writes no event; E5 (#37) adds it.
- **Codes:** random codes are 6 characters from `23456789abcdefghjkmnpqrstuvwxyz`. People may choose their own code in the full form only, in a field labelled "Helbide laburra" with `kode.eus/k/` in front, already filled with a random code: `a-z`, `0-9` and single inner hyphens, 4 to 30 characters, stored lowercase, never editable after creation, never reused after deletion, a small reserved list. A taken code answers "Laburdura erabilita dago."; a proposed code nobody changed is redrawn silently if it was taken meanwhile. This widens the MVP (custom codes were deferred in FOLLOW_UPS.md).
- **Every code ever issued** is kept in its own table, with no owner, so a deleted code stays taken.
- **UTM fields** are stored apart and added to the destination when the redirect entry is written; a field replaces the same `utm_*` parameter in the destination.
- **Destinations:** `http` or `https`, at most 2,048 characters, never a KODE short link (no loops).
- **Paused, unknown, deleted:** paused redirects to a site page, `kode.eus/esteka-etenda`; unknown and deleted answer 404. Blocked (plan 8) redirects to `kode.eus/esteka-blokeatuta`.
- **Data across slices:** foreign keys inside a slice, none across slices. A slice deletes what an account owns when `account.deleted` is published, and a nightly reconciliation in `kode-jobs` deletes what a failed handler left.
- **Dashboard:** new sections Laburdurak and QR kodeak, between Editorea and Estatistikak on desktop; on mobile, a fifth button, "Gehiago", opens them. New and edit are their own pages; a link's page has three tabs (Laburdura, QR kodea, Estatistikak). The empty list shows only a large paste field; pasting creates a link with a random code and opens its page. List: 50 per page, newest first, search on title, destination and code.
- **Rate limits:** 50 new links per account per 24 hours, 1,000 links per account.
- **Re-check:** daily, links not checked for 7 days, in batches of up to 500 URLs; a flagged link is blocked until its destination is changed to a clean one.
- **`/salatu`:** the address, a reason (fraud, malware, spam, other) and an optional description; no reporter email; reports are only stored, for the E7 admin view.
- **Copy:** Claude writes every Basque text; the last plan is the user's review of all of them.
