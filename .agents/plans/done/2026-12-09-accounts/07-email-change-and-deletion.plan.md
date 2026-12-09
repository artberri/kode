<!-- Board: ./board.md -->

# Plan: Email change and deletion

**Issue:** #13 (epic #10)

## Goal

Let people change their account's email and delete their account, both behind the re-authentication check, so a stolen session can't take an account over or erase it. With this plan, #13 and the epic's last sub-issue are done.

## Behaviour

- **B1.** Changing the email needs the re-authentication check: a sign-in within the last 10 minutes, or a code sent to the current address. — _proved by:_ `request-email-change.acceptance.test.ts` › "asks for the re-authentication check 11 minutes after sign-in, and sends nothing", "sends a code to the new address once the check passed, valid 15 minutes", "goes straight on within 10 minutes of sign-in"
- **B2.** Then a 6-digit code goes to the new address, as an `email-change` challenge with the same lifetime, guesses and rate limits as sign-in, tied to the browser by the challenge cookie; the email changes only once the code is typed in the session that asked. — _proved by:_ `request-email-change.acceptance.test.ts` › "sends a code to the new address once the check passed, valid 15 minutes", "refuses the 4th code for one new address in 15 minutes, counted with the sign-in forms", "refuses the 6th request in a minute from one IP, counted with the sign-in forms"; `complete-email-change.acceptance.test.ts` › "changes the address with the right code, uses the challenge up, and ends every other session", "fails the right code on the 6th guess, once 5 wrong ones were typed", "fails the right code once 15 minutes have passed", "fails in another account's session, and counts no guess against the challenge"
- **B3.** If the new address already belongs to an account, the page still says "check your email", that inbox is told it already has an account, and nothing changes. If it gets an account between the request and the confirmation, the confirmation fails and nothing changes. — _proved by:_ `request-email-change.acceptance.test.ts` › "tells a new address that has an account so, with no code, and answers as if it sent one"; `complete-email-change.acceptance.test.ts` › "fails once the new address got an account in between, and changes nothing"
- **B4.** Once the email changes, every other session of the account ends; the one that made the change stays signed in. — _proved by:_ `complete-email-change.acceptance.test.ts` › "changes the address with the right code, uses the challenge up, and ends every other session"; `session-repository.contract.test.ts` › "deletes every session of the account but the one kept, and leaves other accounts' alone"
- **B5.** Deleting the account needs the re-authentication check and the account's email typed to confirm (trimmed, any case); anything else deletes nothing. — _proved by:_ `delete-account.acceptance.test.ts` › "asks for the re-authentication check 11 minutes after sign-in, and deletes nothing", "refuses any email but the account's, and deletes nothing", "goes on once the re-authentication check passed"; `delete-account-form.test.tsx` › "says the address isn't the account's, tied to the field, keeping what was typed"
- **B6.** Deleting removes the account at once with everything it owns (sessions, challenges), ends every session, clears the session cookie, sends a goodbye email to the address and lands on the site. — _proved by:_ `delete-account.acceptance.test.ts` › "deletes the account with its sessions and challenges, and says goodbye", "deletes a pending code sent for the account, so it can't be used", "still deletes when the goodbye email can't be sent, and logs why"; `account-repository.contract.test.ts` › "deletes an account with its sessions and challenges, and leaves other accounts' alone"; `settings-handlers.acceptance.test.ts` › "deletes the account, clears its cookies and goes to the site, logging the account's id"
- **B7.** After deletion, the address can sign up again as a new account. — _proved by:_ `delete-account.acceptance.test.ts` › "lets the address sign up again, as a new account"

## Context

### Sources

- [brief.md](brief.md) (Email change, Delete), [06-settings-and-export.plan.md](06-settings-and-export.plan.md) (the re-authentication check), [02b-remove-link.plan.md](02b-remove-link.plan.md) and [0025](../../../docs/decisions/0025-sign-in-by-code-only.md): challenges are completed by code only, so the brief's "link and code" to the new address is a code alone here.

### Key files

| Area           | Files                                                                                |
| -------------- | ------------------------------------------------------------------------------------ |
| Accounts slice | `src/accounts/application/`, `src/accounts/infrastructure/` (stores, email renderer) |
| Settings       | the settings page from plan 06                                                       |

### Contracts

- **Use cases** (one file each): `RequestEmailChange` (session, new email, IP) → `sent` with a challenge id, or `reauthentication-needed` when the session didn't sign in within 10 minutes, so the page runs plan 06's check first; `CompleteEmailChange` (session, challenge id, code, IP), with `guessCode` and `failCompletion` from `complete-challenge.ts`; `DeleteAccount` (session, typed email).
- **Requests:** the actions follow plan 03's pattern: a thin shell over a handler that takes the cookie jar and headers as interfaces, each command through `runCommand`. The deletion's line carries the deleted account's id, so the log shows when it went; neither address of an email change is logged.
- **Email kinds:** `email-change` (a code, to the new address), `email-change-taken` (no code, to a new address that has an account), `goodbye` (no code, no link).
- **Domain and ports:** `Account.changeEmail(email)` returns the changed account (no `now`: an account stores no change date), saved through `AccountRepository.save`; `AccountRepository` gains `delete`; `SessionRepository` gains `deleteAllForAccountExcept(accountId, keepId)` ([0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)).
- **Copy:** `dashboard_settings_email_…`, `dashboard_settings_delete_…`, `email_email_change_…`, `email_goodbye_…`.

### Dependencies

- Plan 06.
- No artboards for the email change and delete flows: the user chose to build them to the settings artboard (`ArbelaEzarpenak`) and the code page (`KontuaKodea`, `KontuaKodeaErroreak`), and to judge the result from screenshots.

## Open questions and risks

| #   | Question or risk                                                                                                                  | Source          | Affects | Status                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A deleted account's username stays blocked for 6 months                                                                           | #13             | —       | Deferred: #28, which builds usernames                                                                                                                      |
| 2   | Deleting an account must also clear its KV entries and R2 objects once short links and bio pages exist                            | Plan 06, risk 2 | —       | Deferred: noted on #17 and #28; the account raises `account.deleted` for their handlers ([0021](../../../docs/decisions/0021-in-process-domain-events.md)) |
| 3   | The brief sends a link and a code to the new address, but plan 02b removed links. Resolved (2026-12-08): code only, like sign-in. | Plan 02b        | Phase 1 | Resolved                                                                                                                                                   |
| 4   | No email-change or delete artboard. Resolved (2026-12-08): build to the settings and code artboards, signed off from screenshots. | Planning        | Both    | Resolved                                                                                                                                                   |

## Phase 1: Change the email ✅

> Design: `ArbelaEzarpenak` (the settings page) and `KontuaKodea` / `KontuaKodeaErroreak` (the code page) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: an email change end to end on `bun run preview` with two verified addresses.

**Description:** Re-authentication, then a code to the new address, then the change and the end of the other sessions.

**Outside-in TDD checklist:**

- [x] Acceptance tests (B1, B2, B3, B4): `src/accounts/application/__tests__/request-email-change.acceptance.test.ts` and `complete-email-change.acceptance.test.ts`, with the fakes: recent and old sign-ins, a taken address, a wrong code, another account's session, the address taken in between, other sessions ended
- [x] Unit test: `Account.changeEmail`
- [x] Contract test: `deleteAllForAccountExcept` on `SessionRepository`, fake and D1
- [x] Component test (B1, B2): the email-change form and its states

**To-do:**

- [x] `RequestEmailChange` and `CompleteEmailChange`; `Account.changeEmail`; `deleteAllForAccountExcept` on `SessionRepository`
- [x] The two email kinds and their copy, confirmed with the user
- [x] The form in settings, the page that asks for the re-authentication code (first used here, and reused by phase 2), and the page that asks for the new address's code

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] The user changes an email end to end on `bun run preview` with two verified addresses (the sign-off).

## Phase 2: Delete the account ✅

> Design: `ArbelaEzarpenak` (its "Ezabatu kontua…" button) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: a deletion end to end on `bun run preview`.

**Description:** Re-authentication, the typed email, the deletion and the goodbye email.

**Outside-in TDD checklist:**

- [x] Acceptance test (B5, B6, B7): `src/accounts/application/__tests__/delete-account.acceptance.test.ts`, with the fakes: a wrong typed email, an old sign-in, the deletion, signing up again
- [x] Contract test: `delete` on `AccountRepository`, fake and D1, with the cascade
- [x] Component test (B5): the delete form says what is lost and needs the email typed

**To-do:**

- [x] `deleteAccount`; `delete` on `AccountRepository`
- [x] The `goodbye` email kind and the delete copy, confirmed with the user
- [x] The delete form in settings; the action clears the cookie and redirects to `https://kode.eus/` (`http://localhost:<port>/` under `next dev`)
- [x] Close #13 in the commit that finishes this plan (`Closes #13`), and check whether #10 can close

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] After deletion, the local D1 holds no row for the account.
- [x] The user deletes an account end to end on `bun run preview` (the sign-off).

## Next step

The sign-offs: the user changes an email (phase 1) and deletes an account (phase 2) end to end, on `bun run preview` or in production. Then both phases get their ✅, the closing commit says `Closes #13`, plan 07 is ticked on the board, and #10 is checked for closing.
