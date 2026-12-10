<!-- Board: ./board.md -->

# Plan: Report page

**Issue:** #22 (epic #15)

**Autopilot:** on

## Goal

Anyone can report a short link that leads somewhere harmful, at `kode.eus/salatu`, without an account. Reports are stored for the admin view (E7), which reads them; nothing acts on them automatically.

## Behaviour

- **B1.** `kode.eus/salatu` shows a form: the short link's address (prefilled from `?k=<code>`, which the paused and blocked pages will pass, plans 05 and 09), a reason (iruzurra, software kaltegarria, spama, beste bat), an optional description up to 1,000 characters, and Turnstile. — _proved by:_ `report-form.test.tsx` (asks for the address, a reason, an optional description and shows Turnstile; starts with the code passed)
- **B2.** The address may be typed as `kode.eus/k/<code>`, `kode.eus/q/<code>`, with or without `https://`, or as the bare code; anything else is refused under the field. — _proved by:_ `report-short-link.acceptance.test.ts` (finds the link from each address form; refuses the address)
- **B3.** A report for an existing code (active, paused or blocked) is stored with the code, the reason, the description and when; the page then thanks the reporter. — _proved by:_ `report-short-link.acceptance.test.ts` (stores a report of an existing link…) and `report-form.test.tsx` (thanks the reporter)
- **B4.** A report for a code that doesn't exist, or a deleted one, gets the same thanks and stores nothing, so the form doesn't tell which codes exist. — _proved by:_ `report-short-link.acceptance.test.ts` (thanks the reporter of a code no link holds / of a deleted link)
- **B5.** No email, IP, account or cookie is stored with a report. — _proved by:_ `report-short-link.acceptance.test.ts` (keeps nothing about the reporter)
- **B6.** A request without a passing Turnstile token, or over 5 reports a minute from one IP, stores nothing and shows the "too many attempts" or "try again" error. — _proved by:_ `report-short-link.acceptance.test.ts` (bot check fails; over 5 reports a minute) and `report-handler.acceptance.test.ts`
- **B7.** A link's reports are deleted with the link (same slice, foreign key with cascade); they stay out of the owner's export, since they are about the link, not given by the owner. — _proved by:_ `abuse-report-repository.contract.test.ts` (loses a link's reports when the link is deleted) and `export-short-link-data.acceptance.test.ts` (leaves out the reports)
- **B8.** The command's log line holds the outcome and reason, never the code or the description. — _proved by:_ `report-short-link.acceptance.test.ts` (logs the outcome, and neither the code, the description nor the IP)

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (`/salatu`).
- [URLS.md](../../../docs/URLS.md) (`salatu` is already in the slug table, `report`); [MVP.md](../../../docs/MVP.md) (Abuse).
- The bot-protection plan of the accounts board (`.agents/plans/done/2026-12-09-accounts/04-bot-protection.plan.md`): Turnstile, the per-IP limiter and their CSP.
- Design: `EstekaEtenda` (its "Salatu esteka hau" link, added in plan 05); the form isn't drawn and follows the sign-in forms.
- [docs/decisions/README.md](../../../docs/decisions/README.md) (annexes) and [0026](../../../docs/decisions/0026-turnstile-bot-check.md).

### Key files

| Area      | Files                                                                                                                                                                                                                              |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bot check | [src/accounts/infrastructure/turnstile-bot-check.ts](../../../src/accounts/infrastructure/turnstile-bot-check.ts), `src/accounts/application/bot-check.ts`, the `ratelimits` bindings in [wrangler.jsonc](../../../wrangler.jsonc) |
| CSP       | [src/shared/routing/host-routing.ts](../../../src/shared/routing/host-routing.ts), [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md)                                                                                   |
| Page      | [src/shared/routing/pages.ts](../../../src/shared/routing/pages.ts) (`report`), `src/app/`                                                                                                                                         |
| Privacy   | [src/app/pribatutasuna/privacy.eu.mdx](../../../src/app/pribatutasuna/privacy.eu.mdx), [src/app/baldintzak/terms.eu.mdx](../../../src/app/baldintzak/terms.eu.mdx)                                                                 |

### Terms

- **Abuse report** (new): a report someone sends about a short link that leads somewhere harmful, kept for review. Code: `AbuseReport`, `ReportReason` (`fraud`, `malware`, `spam`, `other`), `AbuseReportRepository` (`src/short-links/`). Basque: _Salaketa_. Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **D1:** `abuse_reports` (`id`, `short_link_id` references `short_links(id)` on delete cascade, `reason`, `description`, `created_at`).
- **Use case** `ReportShortLink` (command `short-links.report_short_link`) with ports `AbuseReportRepository`, `ShortLinkRepository`, and the slice's own `BotCheck` and `RateLimiter` ports (slices don't share; the adapters may wrap the same Turnstile and binding: a third `ratelimits` binding, 5 a minute).
- **Headers:** `/salatu` on the site host gets the bot check's CSP, as the sign-in pages have.

### Dependencies

- Plan 03 (`ShortLinkRepository`).

## Open questions and risks

| #   | Question or risk                                                              | Source   | Affects | Status                                                                                                                                                                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------- | -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | The Turnstile widget is set for `app.kode.eus`; `/salatu` is on `kode.eus`.   | Planning | Phase 1 | Resolved: the phase adds `kode.eus` to the widget's domains in `infra/`                                                                                                                                                                                                                                                              |
| 2   | 0026 limits Turnstile to `/sortu-kontua` and `/hasi-saioa` on `app.kode.eus`. | Audit    | Phase 1 | Resolved: under the decisions README's annex rule, the phase amends 0026 once so its Decision names "the pages and hosts in the annex", lists the two pages there, and adds `/salatu` on `kode.eus` with a dated line; 0026's rule (a form that sends something on a person's behalf, no cookies, only those pages' CSP) still holds |
| 3   | The form isn't drawn.                                                         | Planning | Phase 1 | Resolved: follows the sign-in forms; sign-off below                                                                                                                                                                                                                                                                                  |
| 4   | Nobody acts on reports until E7.                                              | Planning | Phase 1 | Resolved: accepted; the user can read them with `wrangler d1 execute` meanwhile, documented in DEPLOYMENT.md                                                                                                                                                                                                                         |

## Phase 1: Take abuse reports at /salatu

**Description:** The page, its form, the use case, the table, the bot check and the privacy policy.

> Sign-off: `kode.eus/salatu` at 390 px and 1440 px (empty, with an error, thanks), and 0026's annex with `/salatu` in it.

**Outside-in TDD checklist:**

- [x] Acceptance test (B2, B3, B4, B5, B6, B8): `ReportShortLink` with the fakes
- [x] Contract test: `AbuseReportRepository`, fake and D1; a report goes when its link is deleted (B7)
- [x] Acceptance test (B6): the page's handler: bot check, rate limit, thanks
- [x] Component test (B1): the form by role and label, prefilled from `?k=`
- [x] Unit test: `host-routing.ts` gives `/salatu` the bot check's policy on the site host only

**To-do:**

- [x] Table, migration, queries, repository, use case, registration
- [x] The `salatu` route on the site host, its messages, `generateMetadata` (`noindex`)
- [x] `infra/`: `kode.eus` in the Turnstile widget's domains; the `ratelimits` binding; `bun run cf-typegen`
- [x] Amend 0026 with its annex (risk 2) and link it from SECURITY_HEADERS.md's `/salatu` row
- [x] Privacy policy (what a report keeps, no reporter data) and terms (reports and what KODE may do with a reported link)
- [x] DEPLOYMENT.md: how to read reports before E7
- [x] Write this phase's **Terms** to their glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] With `run-app` on `bun run preview`: the CSP lets Turnstile load on `/salatu` and nowhere else on the site; screenshots for the sign-off.

## Next step

Phase 1 is built and its checks pass; it waits for the sign-off above and for the last Verify item (Turnstile loading on `/salatu`, seen in a browser with network access). Then the last commit archives this plan: tick it on `board.md` with its branch, `feat/report-page-phase-1`.
