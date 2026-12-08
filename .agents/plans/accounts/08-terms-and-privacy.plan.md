<!-- Board: ./board.md -->

# Plan: Terms and privacy

**Issue:** #111 (epic #10)

## Goal

Publish KODE's terms of use and its privacy and cookies policy on `kode.eus`, and ask for the terms on sign-up, recording what each account accepted. KODE is a personal, non-commercial project today, and the pages say so; they change if that does.

## Behaviour

- **B1.** The sign-up page's lead asks only for an email address: "Idatzi zure helbide elektronikoa, eta kode bat bidaliko dizugu kontua sortzeko." It mentions no username. — _proved by:_ `src/app/dashboard/(signed-out)/sortu-kontua/__tests__/page.test.tsx`
- **B2.** `kode.eus/baldintzak` (terms of use) and `kode.eus/pribatutasuna` (privacy and cookies) answer 200, set no cookie, link to each other, and are linked from the site footer. — _proved by:_ `src/app/baldintzak/__tests__/page.test.tsx`, `src/app/pribatutasuna/__tests__/page.test.tsx`, `src/app/__tests__/site-footer.test.tsx`; the 200 and no cookie by `scripts/check-hosts.sh` on the preview
- **B3.** A sign-up request without the terms checkbox ticked sends no code and says so under the box, whether or not the address already has an account. — _proved by:_ `request-sign-up.acceptance.test.ts` › "sends nothing without the terms accepted, whatever the account state"; `sign-up-terms.acceptance.test.ts` › "sign-up: says the terms must be accepted for a new address, keeps what was typed, and sends nothing", "sign-up: says the same for an address that has an account, and sends nothing"; `request-form.test.tsx` › "sign-up: says the terms must be accepted, announced and tied to the box, keeping the address"
- **B4.** An account created through sign-up records when it accepted the terms and which version (`TERMS_VERSION`, the terms' date). — _proved by:_ `complete-challenge-by-code.acceptance.test.ts` › "records on the new account when it accepted the terms, and which version"; `account-repository.contract.test.ts` › "reads back when an account accepted the terms and which version"
- **B5.** The data export includes both fields. No account existed before this plan, so every account has them. — _proved by:_ `export-account-data.acceptance.test.ts` › "holds the account's address, when it was created, and its live sessions"
- **B6.** The sign-in form doesn't ask for the terms. — _proved by:_ `sign-up-terms.acceptance.test.ts` › "sign-in: asks for no terms"; `request-form.test.tsx` › "sign-in: asks for no terms"

## Context

### Sources

- The conversation that planned it (2026-12-08): two pages as `docs/URLS.md` already maps them; no cookie banner; the checkbox wording; recording the date and version; the controller and contact; the outline below.
- A reference terms and privacy page in Basque, which the user supplies in phase 1: the model for the wording, not text to copy.
- The GDPR in Basque and Spanish, published by the Basque data protection agency (<https://www.euskadi.eus/contenidos/informacion/20161118/eu_def/adjuntos/rgpd_2016R0679-es-eu.pdf>): the pages link to it and use its terms (_Datuak babesteko Erregelamendu Orokorra_, DBEO; _tratamenduaren arduraduna_, _irispide-eskubidea_, _ezerezteko eskubidea_, _datuak transferitzeko eskubidea_, _kontrol-agintaritza_). Article 13 lists what the privacy page must say.
- The AEPD's cookie guide (<https://www.aepd.es/guias/guia-cookies.pdf>), pages 9-10: authentication cookies and user-security cookies are exempt from art. 22.2 LSSI, so they need neither information nor consent; it recommends naming them in general terms in the privacy or cookie policy, for transparency.
- [MVP.md](../../../docs/MVP.md) (Site: legal pages; the impersonation rule for bio pages), [URLS.md](../../../docs/URLS.md) (`/baldintzak`, `/pribatutasuna`, `/salatu`), [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md) (no cookies on public pages).

**Decided while planning:**

- **No cookie banner.** The only cookies are `__Host-kode_session` and `__Host-kode_challenge`, both on `app.kode.eus`, for authentication: exempt, per the AEPD guide. `kode.eus` sets none, and nothing in `src/` uses `localStorage`, `sessionStorage` or IndexedDB (checked 2026-12-08). The privacy page names the two cookies instead.
- **Legal frame.** GDPR and the LOPDGDD apply. LSSI's information duties (NIF, address) are for an economic activity, which KODE isn't today; the terms say KODE is a personal project without commercial activity for now, and that the terms change, announced by email beforehand, if that changes.
- **Controller:** Alberto Varela Sánchez, as a private person, contact `kaixo@kode.eus`. No postal address or NIF.
- **Checkbox wording:** "Erabilera-baldintzak onartzen ditut, eta pribatutasun-politika irakurri dut." The account's data rest on providing the service (GDPR art. 6.1.b), not on consent, so the privacy policy is read, not accepted.
- **Minimum age 14** (LOPDGDD art. 7); under 18, with a parent's or guardian's knowledge.
- **Long text in MDX.** Each page's body is one MDX file per language beside its route (`src/app/baldintzak/terms.eu.mdx`, `src/app/pribatutasuna/privacy.eu.mdx`), imported by `page.tsx`: about 100 paragraphs as `eu.json` messages would be unreadable to edit and review. Titles, descriptions and the "last updated" label stay in `messages/eu.json`. It is an exception to the Copy rule, so phase 1 writes its decision record (`docs/decisions/<next number>-long-copy-in-mdx.md`) and a line under Copy in `AGENTS.md`.
- **Respect:** the terms refuse racism, machismo (_matxismoa_, not _sexismoa_), transphobia, homophobia, biphobia, islamophobia, antisemitism, fascism, body shaming, ableism, ageism and support for genocide; people are called by their correct pronouns, and nobody's identity is questioned. Accounts that don't accept it are deleted, and reported to the competent authority when needed.

**Outline:** the pages cover the whole planned service (accounts, short links and dynamic QR codes, bio pages, stats about visitors, reports), not only what exists today, written so that each part applies when it is used. The confirmed text replaces this outline when phase 1 writes the copy.

**First outline:**

- `/baldintzak`, Erabilera-baldintzak: last updated date and a table of contents; 1 KODE (a free personal project, no ads, no commercial activity for now; the QR generator runs in the browser and sends nothing); 2 Minimum age; 3 The account (sign-in by emailed code, so keeping that mailbox safe is the owner's job; one real address per person); 4 Responsible use (limits and the bot check apply, and getting around them isn't allowed; nothing illegal, no phishing, malware or spam; no impersonation; KODE can disable a link or an account); 5 Your content (yours, and your responsibility; KODE claims no rights over it or over QR codes); 6 No warranty (as it is; it may change or end, with notice by email and time to export); 7 Changes (important ones announced by email; the published version is the one in force); 8 Contact.
- `/pribatutasuna`, Pribatutasun-politika eta cookieak: last updated date and a table of contents; 1 Controller; 2 The data (the account: email, creation date, terms acceptance; sessions: a hash, sign-in date, last use; codes, stored as an HMAC; the IP, which Cloudflare sees for the rate limits and Turnstile and KODE doesn't store; the QR generator: nothing); 3 Purposes (the service, security against abuse, the service's own emails only); 4 Legal basis (art. 6.1.b, and 6.1.f for security); 5 Retention (codes 15 minutes, sessions 14 days from last use and at most 90, the account until deleted, at once and completely); 6 Recipients (no sale, no ads; Cloudflare for hosting, the database in the EU, email and Turnstile, a US company under the EU-US Data Privacy Framework; authorities when the law requires); 7 Rights (most in settings: export, change email, delete; the rest by email; a complaint to the AEPD, linked); 8 Cookies (the two cookies, each with its purpose and lifetime; none on `kode.eus`; Turnstile on the sign-up and sign-in forms).

### Key files

| Area               | Files                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site               | [src/app/site-footer.tsx](../../../src/app/site-footer.tsx), [src/app/page.tsx](../../../src/app/page.tsx), [src/shared/routing/pages.ts](../../../src/shared/routing/pages.ts) (`privacy`, `terms`)                                                                                                                                                                                              |
| Sign-up page       | [src/app/dashboard/(signed-out)/sortu-kontua/page.tsx](<../../../src/app/dashboard/(signed-out)/sortu-kontua/page.tsx>), [src/accounts/infrastructure/ui/request-form.tsx](../../../src/accounts/infrastructure/ui/request-form.tsx), [src/accounts/infrastructure/web/sign-in-handlers.ts](../../../src/accounts/infrastructure/web/sign-in-handlers.ts) (`handleRequest`)                       |
| Use cases          | [request-sign-up.ts](../../../src/accounts/application/request-sign-up.ts) (`RequestSignUp`, input `RequestInput` in [request.ts](../../../src/accounts/application/request.ts)), [start-session.ts](../../../src/accounts/application/start-session.ts) (`Account.create` on a sign-up code), [export-account-data.ts](../../../src/accounts/application/export-account-data.ts) (`AccountData`) |
| Domain and storage | [account.ts](../../../src/accounts/domain/account.ts), [email-challenge.ts](../../../src/accounts/domain/email-challenge.ts), [src/shared/db/schema/accounts.ts](../../../src/shared/db/schema/accounts.ts) (`accounts`, `emailChallenges`), `migrations/`                                                                                                                                        |
| Copy               | [messages/eu.json](../../../messages/eu.json) (`dashboard_sign_up_lead`, the pages' titles and descriptions); the pages' MDX files; `next.config.ts` and `src/mdx-components.tsx` for `@next/mdx`                                                                                                                                                                                                 |

### Terms

- **Terms acceptance** (new): when an account accepted the terms of use, and which version, recorded once at sign-up. Code: `termsAcceptedAt` and `termsVersion` on `Account`, with `TERMS_VERSION` the terms' date. Basque: none. Glossary: `docs/GLOSSARY.md`. Phase 2.

### Contracts

- **Pages:** `kode.eus/baldintzak` and `kode.eus/pribatutasuna`, Basque only, indexed, no cookie, the site's Content Security Policy unchanged. Their body comes from an MDX file per language, compiled at build time.
- **Use case:** `RequestSignUp` takes whether the terms were accepted, and refuses without them (`terms-not-accepted`), before the bot check, the rate limits or any email. A sign-up challenge carries `TERMS_VERSION`; completing it creates the account with `termsAcceptedAt` (the completion time) and `termsVersion`.
- **Schema:** a migration adds `terms_accepted_at` and `terms_version` to `accounts`, NOT NULL, since no account existed yet (decided 2026-12-09), so it rebuilds the table and stops if a row exists; and nullable `terms_version` to `email_challenges`, which only a sign-up carries.
- **Export:** `AccountData.account` gains `termsAcceptedAt` and `termsVersion`.
- **Shared UI:** a new `Checkbox` in `src/shared/ui/`, mirrored in the design-system artifact.

### Dependencies

- Plan 03 (the sign-up page), done. Plan 07 doesn't block it.

## Open questions and risks

| #   | Question or risk                                                                           | Source   | Affects | Status                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------ | -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Turnstile may leave something in the browser's storage; the cookies section must say what. | Planning | Phase 1 | Resolved (2026-12-08, the production sign-up page in headless Chrome): no cookie on any domain and nothing in the page's own storage; Turnstile's frame from `challenges.cloudflare.com` keeps one `localStorage` key, `cf.turnstile.u`, for the bot check. The cookies section names it as security storage |
| 2   | Asking existing accounts to accept again when the terms change.                            | Planning | —       | Deferred: nothing changes them yet; `docs/FOLLOW_UPS.md`, Legal                                                                                                                                                                                                                                              |
| 3   | Updating the terms if KODE becomes a business (controller, LSSI duties).                   | Planning | —       | Deferred: not today; `docs/FOLLOW_UPS.md`, Legal                                                                                                                                                                                                                                                             |
| 4   | The pages' sections for links, bio pages and stats, and the `/salatu` report page.         | MVP.md   | —       | Deferred: they come with those features; the `docs/PRE_PR_REVIEW.md` line keeps the privacy page in step, and `/salatu` is already in MVP.md and URLS.md                                                                                                                                                     |

## Phase 1: Publish the terms and privacy pages ✅

**Description:** The two legal pages on `kode.eus`, linked from the footer, and the sign-up lead without the username. It comes first because the checkbox in phase 2 links to these pages.

**Outside-in TDD checklist:**

- [x] Component test (B2): each page renders its heading, last updated date, table of contents and the link to the other page
- [x] Component test (B2): the site footer links to both pages
- [x] Component test (B1): the sign-up page's lead mentions no username

**To-do:**

- [x] Ask the user for an example terms and privacy page in Basque whose wording they trust, and model the text on it, in KODE's own sentences
- [x] Check what Turnstile leaves in the browser's storage, and resolve risk 1 (checked on production, which has the real widget; the local preview runs Cloudflare's test keys)
- [x] Draft both pages' Basque copy from the outline in **Context**, and confirm it with the user before committing
- [x] Set up MDX: `bun add @next/mdx @mdx-js/loader @mdx-js/react`, `bun add -d @types/mdx remark-gfm` (tables), `createMDX` in `next.config.ts` with `remark-gfm` given by name (Turbopack takes plugins only as strings), and the required `src/mdx-components.tsx` mapping headings, links and tables to the site's styles. Check it builds on `bun run build` and renders on `bun run preview` before writing the pages on it
- [x] The decision record for long copy in MDX, `Proposed`, added to the README's list, and the line under Copy in `AGENTS.md`: long documents live in MDX, one file per language, and their titles and metadata stay in `messages/`. Load `writing-for-agents` first
- [x] The confirmed text as `terms.eu.mdx` and `privacy.eu.mdx`; `legal_terms_…` and `legal_privacy_…` messages only for titles and descriptions; the "last updated" line lives in the MDX file, so the whole document reads in one place. "salatu" stays plain text until `/salatu` exists
- [x] `kode.eus/baldintzak` and `kode.eus/pribatutasuna` pages under `src/app/`, with `generateMetadata()`, built from the existing tokens and type styles
- [x] Footer links to both pages in `site-footer.tsx` (the MVP home artboard's footer: the wordmark with its tagline and a "Legala" column, on every site page; `app.kode.eus/baldintzak` and `/pribatutasuna` redirect to the site)
- [x] `dashboard_sign_up_lead`: "Idatzi zure helbide elektronikoa, eta kode bat bidaliko dizugu kontua sortzeko."
- [x] `docs/FOLLOW_UPS.md`: a Legal section with risks 2 and 3, plus the switch from the Safe Browsing API to Web Risk if KODE becomes a business
- [x] The privacy rule, for agents and reviews: a change that collects new personal data, sets a cookie or uses browser storage, or adds a third party is checked against `/pribatutasuna` (and `/baldintzak` when it changes what people may do), and updates them in the same pull request. It goes in `AGENTS.md` (Architecture, beside "Account data leaves with its owner"), in `create-plan` (step 3, the phase rules) and in `docs/PRE_PR_REVIEW.md`. Load `writing-for-agents` first
- [x] Screenshots of both pages at phone and desktop widths, and the user's OK before committing

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] On `bun run preview`, both pages answer 200 on `kode.eus`, render their MDX body, tables included, and set no cookie.

## Phase 2: Accept the terms on sign-up

**Description:** The sign-up form's required checkbox, and the account recording what it accepted. About 15 files, more than usual: the use case, the storage and the form only work together, and without the form the use case would refuse every sign-up.

**Outside-in TDD checklist:**

- [x] Acceptance test (B3): `RequestSignUp` without the terms sends no code and answers `terms-not-accepted`, for a new address and for one with an account
- [x] Acceptance test (B4): signing up with the terms, then the code, creates an account with `termsAcceptedAt` and `TERMS_VERSION`
- [x] Acceptance test (B5): `ExportAccountData` includes both fields
- [x] Contract test: the account and challenge repositories keep the new fields, against the fakes and D1
- [x] Acceptance test (B3): `handleRequest` for sign-up reads the checkbox field, and shows the error without it
- [x] Component test (B3, B6): the sign-up form has the required checkbox with both links, ticked off by default, with its error tied to it; the sign-in form has none
- [x] Component test: `Checkbox`, by role and label

**To-do:**

- [x] `TERMS_VERSION` in the accounts domain, the same date the terms page shows
- [x] `Account` gains `termsAcceptedAt` and `termsVersion`; a sign-up `EmailChallenge` carries the version; `startSession` sets them on `Account.create`
- [x] Drizzle schema and migration: the three columns, NOT NULL on `accounts`, with an integration test that a sign-up code sent before it fails and an existing account stops it
- [x] `RequestSignUp` refuses without the terms
- [x] `AccountData` and the export
- [x] `Checkbox` in `src/shared/ui/`, built to the design system's field styles
- [x] The checkbox on the sign-up form, with its copy confirmed by the user: the label, and the error under it. Its links go to the site's pages through `siteHomeFor` (`src/shared/routing/host-routing.ts`): the sign-up page is on the app host, where a bare `/baldintzak` is the dashboard's and answers 404
- [x] Screenshots of the sign-up form (unticked, error, ticked) at phone and desktop widths, and the user's OK before committing (the user checked it by hand on `bun run dev`, 2026-12-09)
- [ ] Publish `Checkbox` to the design-system artifact: its `README.md` and `preview.html`, `components/bundle.js`, `bundle.css`, `index.d.ts`, and `lastChange`
- [x] Write this phase's **Terms** to `docs/GLOSSARY.md`

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] On `bun run dev`, a sign-up with the box ticked creates an account whose row in the local D1 has the date and version.

## Next step

Phase 2: publish `Checkbox` to the design-system artifact, then close the phase. Before: `Checkbox` in `src/shared/ui/` and the checkbox on the sign-up form, with its copy confirmed by the user.
