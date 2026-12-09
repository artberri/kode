# Board: E1 · Accounts

Epic #10. Brief: [brief.md](brief.md).

## Plans

1. [x] `01-sign-in-core.plan.md` — logging (one line per command, no personal data), the accounts decision record, and the sign-up, sign-in and session use cases with in-memory fakes (#11) (depends on: —) | feat/accounts-sign-in-core-phase-4
    - [x] **1b.** `01b-use-case-classes.plan.md` — the shared building blocks, and the accounts use cases as command and query classes with abstract-class ports ([0022](../../../docs/decisions/0022-command-query-classes-and-diod.md)) (depends on: #1, PR #88) | refactor/use-case-classes-phase-2
2. [x] `02-sign-in-adapters.plan.md` — accounts, sessions and email challenges in D1, sign-in emails through Cloudflare Email Sending, and a daily cleanup in a `kode-jobs` Worker, wired with diod (#11) (depends on: #1b) | feat/accounts-sign-in-adapters-phase-3
    - [x] **2b.** `02b-remove-link.plan.md` — sign in with an emailed code only: the link, its token and its use case go, with a decision record superseding part of [0018](../../../docs/decisions/0018-accounts-and-sign-in.md) (#11) (depends on: #2) | refactor/remove-sign-in-link-phase-1
3. [x] `03-sign-in-pages.plan.md` — sign-up, sign-in and code pages, the dashboard guard and sign-out; closes #11 (depends on: #2b, artboards) | feat/accounts-sign-in-pages-phase-2
4. [x] `04-bot-protection.plan.md` — Turnstile on both forms and rate limits per IP and per address (#12) (depends on: #3) | feat/accounts-bot-protection-phase-2
5. [x] `05-dashboard-shell.plan.md` — navigation, account menu and empty states (#14) (depends on: #3, artboards) | feat/accounts-dashboard-shell-phase-1
6. [x] `06-settings-and-export.plan.md` — the settings page, the JSON export and the re-authentication check (#13) (depends on: #4, #5) | feat/accounts-settings-and-export-phase-2
7. [x] `07-email-change-and-deletion.plan.md` — change the email and delete the account; closes #13 (depends on: #6) | feat/accounts-email-change-and-deletion-phase-2
8. [x] `08-terms-and-privacy.plan.md` — the terms and privacy pages, and accepting the terms on sign-up; closes #111 (depends on: #3) | feat/accounts-terms-and-privacy-phase-2
