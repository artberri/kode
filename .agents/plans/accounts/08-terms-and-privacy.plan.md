<!-- Board: ./board.md -->

# Plan: Terms and privacy

**Issue:** #111 (epic #10)

## Goal

Publish KODE's terms of use and its privacy and cookies policy on `kode.eus`, and ask for the terms on sign-up, recording what each account accepted. KODE is a personal, non-commercial project today, and the pages say so; they change if that does.

## Behaviour

- **B1.** The sign-up page's lead asks only for an email address: "Idatzi zure helbide elektronikoa, eta kode bat bidaliko dizugu kontua sortzeko." It mentions no username. — _proved by:_
- **B2.** `kode.eus/baldintzak` (terms of use) and `kode.eus/pribatutasuna` (privacy and cookies) answer 200, set no cookie, link to each other, and are linked from the site footer. — _proved by:_
- **B3.** A sign-up request without the terms checkbox ticked sends no code and says so under the box, whether or not the address already has an account. — _proved by:_
- **B4.** An account created through sign-up records when it accepted the terms and which version (`TERMS_VERSION`, the terms' date). — _proved by:_
- **B5.** The data export includes both fields; an account created before this plan has neither. — _proved by:_
- **B6.** The sign-in form doesn't ask for the terms. — _proved by:_

## Context

### Sources

- The conversation that planned it (2026-12-08): two pages as `docs/URLS.md` already maps them; no cookie banner; the checkbox wording; recording the date and version; the controller and contact; the outline below.
- A reference terms and privacy page in Basque, which the user supplies in phase 1: the model for the wording, not text to copy.
- The AEPD's cookie guide (<https://www.aepd.es/guias/guia-cookies.pdf>), pages 9-10: authentication cookies and user-security cookies are exempt from art. 22.2 LSSI, so they need neither information nor consent; it recommends naming them in general terms in the privacy or cookie policy, for transparency.
- [MVP.md](../../../docs/MVP.md) (Site: legal pages; the impersonation rule for bio pages), [URLS.md](../../../docs/URLS.md) (`/baldintzak`, `/pribatutasuna`, `/salatu`), [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md) (no cookies on public pages).

**Decided while planning:**

- **No cookie banner.** The only cookies are `__Host-kode_session` and `__Host-kode_challenge`, both on `app.kode.eus`, for authentication: exempt, per the AEPD guide. `kode.eus` sets none, and nothing in `src/` uses `localStorage`, `sessionStorage` or IndexedDB (checked 2026-12-08). The privacy page names the two cookies instead.
- **Legal frame.** GDPR and the LOPDGDD apply. LSSI's information duties (NIF, address) are for an economic activity, which KODE isn't today; the terms say KODE is a personal project without commercial activity for now, and that the terms change, announced by email beforehand, if that changes.
- **Controller:** Alberto Varela Sánchez, as a private person, contact `kaixo@kode.eus`. No postal address or NIF.
- **Checkbox wording:** "Erabilera-baldintzak onartzen ditut, eta pribatutasun-politika irakurri dut." The account's data rest on providing the service (GDPR art. 6.1.b), not on consent, so the privacy policy is read, not accepted.
- **Minimum age 14** (LOPDGDD art. 7); under 18, with a parent's or guardian's knowledge.

**Outline:**

- `/baldintzak`, Erabilera-baldintzak: last updated date and a table of contents; 1 KODE (a free personal project, no ads, no commercial activity for now; the QR generator runs in the browser and sends nothing); 2 Minimum age; 3 The account (sign-in by emailed code, so keeping that mailbox safe is the owner's job; one real address per person); 4 Responsible use (limits and the bot check apply, and getting around them isn't allowed; nothing illegal, no phishing, malware or spam; no impersonation; KODE can disable a link or an account); 5 Your content (yours, and your responsibility; KODE claims no rights over it or over QR codes); 6 No warranty (as it is; it may change or end, with notice by email and time to export); 7 Changes (important ones announced by email; the published version is the one in force); 8 Contact.
- `/pribatutasuna`, Pribatutasuna eta cookieak: last updated date and a table of contents; 1 Controller; 2 The data (the account: email, creation date, terms acceptance; sessions: a hash, sign-in date, last use; codes, stored as an HMAC; the IP, which Cloudflare sees for the rate limits and Turnstile and KODE doesn't store; the QR generator: nothing); 3 Purposes (the service, security against abuse, the service's own emails only); 4 Legal basis (art. 6.1.b, and 6.1.f for security); 5 Retention (codes 15 minutes, sessions 14 days from last use and at most 90, the account until deleted, at once and completely); 6 Recipients (no sale, no ads; Cloudflare for hosting, the database in the EU, email and Turnstile, a US company under the EU-US Data Privacy Framework; authorities when the law requires); 7 Rights (most in settings: export, change email, delete; the rest by email; a complaint to the AEPD, linked); 8 Cookies (the two cookies, each with its purpose and lifetime; none on `kode.eus`; Turnstile on the sign-up and sign-in forms).

### Key files

| Area               | Files                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site               | [src/app/site-footer.tsx](../../../src/app/site-footer.tsx), [src/app/page.tsx](../../../src/app/page.tsx), [src/shared/routing/pages.ts](../../../src/shared/routing/pages.ts) (`privacy`, `terms`)                                                                                                                                                                                              |
| Sign-up page       | [src/app/dashboard/(signed-out)/sortu-kontua/page.tsx](<../../../src/app/dashboard/(signed-out)/sortu-kontua/page.tsx>), [src/accounts/infrastructure/ui/request-form.tsx](../../../src/accounts/infrastructure/ui/request-form.tsx), [src/accounts/infrastructure/web/sign-in-handlers.ts](../../../src/accounts/infrastructure/web/sign-in-handlers.ts) (`handleRequest`)                       |
| Use cases          | [request-sign-up.ts](../../../src/accounts/application/request-sign-up.ts) (`RequestSignUp`, input `RequestInput` in [request.ts](../../../src/accounts/application/request.ts)), [start-session.ts](../../../src/accounts/application/start-session.ts) (`Account.create` on a sign-up code), [export-account-data.ts](../../../src/accounts/application/export-account-data.ts) (`AccountData`) |
| Domain and storage | [account.ts](../../../src/accounts/domain/account.ts), [email-challenge.ts](../../../src/accounts/domain/email-challenge.ts), [src/shared/db/schema/accounts.ts](../../../src/shared/db/schema/accounts.ts) (`accounts`, `emailChallenges`), `migrations/`                                                                                                                                        |
| Copy               | [messages/eu.json](../../../messages/eu.json) (`dashboard_sign_up_lead`)                                                                                                                                                                                                                                                                                                                          |

### Terms

- **Terms acceptance** (new): when an account accepted the terms of use, and which version, recorded once at sign-up. Code: `termsAcceptedAt` and `termsVersion` on `Account`, with `TERMS_VERSION` the terms' date. Basque: none. Glossary: `docs/GLOSSARY.md`. Phase 2.

### Contracts

- **Pages:** `kode.eus/baldintzak` and `kode.eus/pribatutasuna`, Basque only, indexed, no cookie, the site's Content Security Policy unchanged.
- **Use case:** `RequestSignUp` takes whether the terms were accepted, and refuses without them (`terms-not-accepted`), before the bot check, the rate limits or any email. A sign-up challenge carries `TERMS_VERSION`; completing it creates the account with `termsAcceptedAt` (the completion time) and `termsVersion`.
- **Schema:** a migration adds nullable `terms_accepted_at` and `terms_version` to `accounts`, and nullable `terms_version` to `email_challenges`.
- **Export:** `AccountData.account` gains `termsAcceptedAt` and `termsVersion`, `null` for older accounts.
- **Shared UI:** a new `Checkbox` in `src/shared/ui/`, mirrored in the design-system artifact.

### Dependencies

- Plan 03 (the sign-up page), done. Plan 07 doesn't block it.

## Open questions and risks

| #   | Question or risk                                                                           | Source   | Affects | Status                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------ | -------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Turnstile may leave something in the browser's storage; the cookies section must say what. | Planning | Phase 1 | Open: check on `bun run preview` before drafting that section                                                                                            |
| 2   | Asking existing accounts to accept again when the terms change.                            | Planning | —       | Deferred: nothing changes them yet; `docs/FOLLOW_UPS.md`, Legal                                                                                          |
| 3   | Updating the terms if KODE becomes a business (controller, LSSI duties).                   | Planning | —       | Deferred: not today; `docs/FOLLOW_UPS.md`, Legal                                                                                                         |
| 4   | The pages' sections for links, bio pages and stats, and the `/salatu` report page.         | MVP.md   | —       | Deferred: they come with those features; the `docs/PRE_PR_REVIEW.md` line keeps the privacy page in step, and `/salatu` is already in MVP.md and URLS.md |

## Phase 1: Publish the terms and privacy pages

**Description:** The two legal pages on `kode.eus`, linked from the footer, and the sign-up lead without the username. It comes first because the checkbox in phase 2 links to these pages.

**Outside-in TDD checklist:**

- [ ] Component test (B2): each page renders its heading, last updated date, table of contents and the link to the other page
- [ ] Component test (B2): the site footer links to both pages
- [ ] Component test (B1): the sign-up page's lead mentions no username

**To-do:**

- [ ] Ask the user for an example terms and privacy page in Basque whose wording they trust, and model the text on it, in KODE's own sentences
- [ ] Check on `bun run preview` what Turnstile leaves in the browser's storage, and resolve risk 1
- [ ] Draft both pages' Basque copy from the outline in **Context**, as `legal_terms_…` and `legal_privacy_…` messages, and confirm it with the user before committing
- [ ] `kode.eus/baldintzak` and `kode.eus/pribatutasuna` pages under `src/app/`, with `generateMetadata()`, built from the existing tokens and type styles
- [ ] Footer links to both pages in `site-footer.tsx`
- [ ] `dashboard_sign_up_lead`: "Idatzi zure helbide elektronikoa, eta kode bat bidaliko dizugu kontua sortzeko."
- [ ] `docs/FOLLOW_UPS.md`: a Legal section with risks 2 and 3
- [ ] `docs/PRE_PR_REVIEW.md`: a change that stores new personal data, adds a processor or sets a cookie updates `/pribatutasuna` in the same pull request
- [ ] Screenshots of both pages at phone and desktop widths, and the user's OK before committing

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] On `bun run preview`, both pages answer 200 on `kode.eus` and set no cookie.

## Phase 2: Accept the terms on sign-up

**Description:** The sign-up form's required checkbox, and the account recording what it accepted. About 15 files, more than usual: the use case, the storage and the form only work together, and without the form the use case would refuse every sign-up.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B3): `RequestSignUp` without the terms sends no code and answers `terms-not-accepted`, for a new address and for one with an account
- [ ] Acceptance test (B4): signing up with the terms, then the code, creates an account with `termsAcceptedAt` and `TERMS_VERSION`
- [ ] Acceptance test (B5): `ExportAccountData` includes both fields, `null` for an account without them
- [ ] Contract test: the account and challenge repositories keep the new fields, against the fakes and D1
- [ ] Acceptance test (B3): `handleRequest` for sign-up reads the checkbox field, and shows the error without it
- [ ] Component test (B3, B6): the sign-up form has the required checkbox with both links, ticked off by default, with its error tied to it; the sign-in form has none
- [ ] Component test: `Checkbox`, by role and label

**To-do:**

- [ ] `TERMS_VERSION` in the accounts domain, the same date the terms page shows
- [ ] `Account` gains `termsAcceptedAt` and `termsVersion`; a sign-up `EmailChallenge` carries the version; `startSession` sets them on `Account.create`
- [ ] Drizzle schema and migration: the three nullable columns
- [ ] `RequestSignUp` refuses without the terms
- [ ] `AccountData` and the export
- [ ] `Checkbox` in `src/shared/ui/`, built to the design system's field styles
- [ ] The checkbox on the sign-up form, with its copy confirmed by the user: the label, and the error under it
- [ ] Screenshots of the sign-up form (unticked, error, ticked) at phone and desktop widths, and the user's OK before committing
- [ ] Publish `Checkbox` to the design-system artifact: its `README.md` and `preview.html`, `components/bundle.js`, `bundle.css`, `index.d.ts`, and `lastChange`
- [ ] Write this phase's **Terms** to `docs/GLOSSARY.md`

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] On `bun run dev`, a sign-up with the box ticked creates an account whose row in the local D1 has the date and version.

## Next step

Phase 1: ask the user for the example page, then check what Turnstile stores. Run `/execute-plan .agents/plans/accounts/`.
