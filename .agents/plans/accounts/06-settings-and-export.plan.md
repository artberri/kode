<!-- Board: ./board.md -->

# Plan: Settings and export

**Issue:** #13 (epic #10)

## Goal

A settings page where people see their account and download all their data as JSON, and the re-authentication check that plan 07's sensitive actions go through.

## Behaviour

- **B1.** The settings page shows the account's email and when it was created. — _proved by:_ `ezarpenak/__tests__/settings-view.test.tsx` › "shows the account's address, and the day it was created in the Basque Country"
- **B2.** The export downloads `kode-datuak-<YYYY-MM-DD>.json` holding the account (email, created) and its active sessions (signed in, last used, expires), and nothing secret: no token, code, hash or HMAC. — _proved by:_ `export-account-data.acceptance.test.ts` › "holds the account's address, when it was created, and its live sessions", "leaves out the sessions that have expired", "holds nothing secret: no session id, hash, code or HMAC"
- **B3.** The export holds only the signed-in account's data, and a signed-out request gets none. — _proved by:_ `export-account-data.acceptance.test.ts` › "holds only that account's data, never another's"; `ezarpenak/esportatu/__tests__/data-export.test.ts` › "sends a browser with … to sign in, with no data"
- **B4.** The export is assembled from one part per slice, so a later slice adds its data without changing the accounts slice. — _proved by:_ `ezarpenak/esportatu/__tests__/data-export.test.ts` › "puts when it was exported first, then each slice's part, for the account asked", "refuses two parts that hold the same key, so neither hides the other"
- **B5.** A sensitive action passes the re-authentication check at once when the session signed in within the last 10 minutes. — _proved by:_ `start-reauthentication.acceptance.test.ts` › "passes at once 9 minutes after sign-in, sending nothing", "sends a code to the account's address 11 minutes after sign-in, valid 15 minutes"; `session.test.ts` › "signed in recently for 10 minutes after sign-in, not from then on"
- **B6.** Otherwise the check sends a 6-digit code to the account's current email, valid 15 minutes, 5 guesses, tied to the browser by the challenge cookie, under the same rate limits as sign-in; the right code passes and the session counts as recently signed in. — _proved by:_ `start-reauthentication.acceptance.test.ts` › "sends a code to the account's address 11 minutes after sign-in, valid 15 minutes", "refuses the 4th code for one address in 15 minutes, counted with the sign-in forms", "refuses the 6th request in a minute from one IP, counted with the sign-in forms"; `complete-reauthentication.acceptance.test.ts` › "passes with the right code, uses the challenge up, and counts the session as signed in now", "fails the right code on the 6th guess, once 5 wrong ones were typed", "fails the right code once 15 minutes have passed", "fails in another account's session, and counts no guess against the challenge", "refuses the 21st code in a minute from one IP before anything is looked up"

## Context

### Sources

- [brief.md](brief.md) (Sensitive actions, Export), [01-sign-in-core.plan.md](01-sign-in-core.plan.md) (email challenges; `reauthentication` is one of their purposes), [04-bot-protection.plan.md](04-bot-protection.plan.md) (rate limits).
- GDPR Art. 15 and 20: the export covers personal data provided by or observed about the person; sessions are observed data.

### Key files

| Area           | Files                                                                              |
| -------------- | ---------------------------------------------------------------------------------- |
| Accounts slice | `src/accounts/application/` (challenges, sessions), `src/accounts/infrastructure/` |
| Dashboard      | `src/app/dashboard/` (the settings section from plan 05)                           |
| Email          | the renderer in `src/accounts/infrastructure/ui/emails/` (plan 02)                 |

### Contracts

- **Use cases** (one file each): `exportAccountData(accountId)`; `startReauthentication(session)` → `{ status: "passed" }` or `{ status: "code-sent", challengeId }`; `completeReauthentication(session, challengeId, code)`, which marks the session as signed in now.
- **Route:** a `GET` route handler in `src/app/dashboard/` (`/ezarpenak/esportatu`) that reads the session and puts the slices' parts together as `{ exportedAt, account: {...}, sessions: [...] }`, with `Content-Disposition: attachment`. Later slices add keys (`shortLinks`, `bioPage`) through their own export use case.
- **Email kind:** `reauthentication` (a code, no link).
- **Requests:** the export route and the settings actions follow plan 03's pattern: a thin shell over a handler that takes the cookie jar and headers as interfaces. The re-authentication commands run through `runCommand`; the export is a query and leaves no line of its own.
- **Copy:** `dashboard_settings_…`, `email_reauthentication_…`.

### Dependencies

- Plan 05 (the settings section in the shell) and plan 04 (rate limits).
- The user's settings artboard: phase 1 waits for it.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                       | Source   | Affects | Status   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------- | -------- |
| 1   | The export path `/ezarpenak/esportatu` is a proposal. Resolved: the user agreed to it.                                                                                                                                                                                                                                 | Planning | Phase 1 | Resolved |
| 2   | Short links (#17) and bio pages (#28) must add their part to the export, and remove their KV entries and R2 objects when an account is deleted (D1 cascades, KV and R2 don't). Add a note to those issues in phase 1. Resolved: commented on both, and `AGENTS.md` (Architecture) now makes it a rule for every slice. | Planning | —       | Resolved |

## Phase 1: Show settings and export the data

> Design: the settings artboard (to be drawn by the user) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the settings page and a downloaded export.

**Description:** The settings page and the JSON export, built so later slices add their parts.

**Outside-in TDD checklist:**

- [x] Acceptance test (B2, B3): `src/accounts/application/__tests__/export-account-data.acceptance.test.ts`, with the fakes and two accounts
- [x] Unit test (B4): the function in `src/app/` that puts the parts together
- [x] Component test (B1): the settings page

**To-do:**

- [x] `exportAccountData` and a `findActiveByAccount` on `SessionRepository` (fake, D1, contract test)
- [x] The settings page in the shell's settings section, and the export route handler
- [x] The `dashboard_settings_…` copy, confirmed with the user
- [x] Comment on #17 and #28 about the export and the deletion cleanup (risk 2)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] The downloaded file opens as JSON and holds no secret.

## Phase 2: Check it's really you before sensitive actions ✅

**Description:** The re-authentication use cases, reusing email challenges with the `reauthentication` purpose. Plan 07, their first user, builds the page that asks for the code.

**Outside-in TDD checklist:**

- [x] Acceptance tests (B5, B6): `src/accounts/application/__tests__/start-reauthentication.acceptance.test.ts` and `complete-reauthentication.acceptance.test.ts`, one per use case, with the fake clock at 9 and 11 minutes after sign-in, a wrong code, the 6th guess, the rate limits
- [x] Unit test (B5): the "recent sign-in" rule as a pure function

**To-do:**

- [x] `RECENT_SIGN_IN_MS` (10 minutes) in `src/accounts/domain/session.ts`; `startReauthentication` and `completeReauthentication`
- [x] `Session.markSignedIn(now)`, saved through `SessionRepository.save` (unit test on the method)
- [x] The `reauthentication` email kind and its `email_reauthentication_…` copy, confirmed with the user

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Next step

Phase 1, Verify: the user checks the settings page and a downloaded export by hand, then phase 1 gets its ✅ and the plan is ticked on the board.
