<!-- Board: ./board.md -->

# Plan: Email change and deletion

**Issue:** #13 (epic #10)

## Goal

Let people change their account's email and delete their account, both behind the re-authentication check, so a stolen session can't take an account over or erase it. With this plan, #13 and the epic's last sub-issue are done.

## Behaviour

- **B1.** Changing the email needs the re-authentication check: a sign-in within the last 10 minutes, or a code sent to the current address. — _proved by:_
- **B2.** Then a link and a code go to the new address, as an `email-change` challenge with the same lifetime, guesses and rate limits as sign-in; the email changes only once that is completed. — _proved by:_
- **B3.** If the new address already belongs to an account, the page still says "check your email", that inbox is told it already has an account, and nothing changes. If it gets an account between the request and the confirmation, the confirmation fails and nothing changes. — _proved by:_
- **B4.** Once the email changes, every other session of the account ends; the one that made the change stays signed in. — _proved by:_
- **B5.** Deleting the account needs the re-authentication check and the account's email typed to confirm (trimmed, any case); anything else deletes nothing. — _proved by:_
- **B6.** Deleting removes the account at once with everything it owns (sessions, challenges), ends every session, clears the session cookie, sends a goodbye email to the address and lands on the site. — _proved by:_
- **B7.** After deletion, the address can sign up again as a new account. — _proved by:_

## Context

### Sources

- [brief.md](brief.md) (Email change, Delete), [06-settings-and-export.plan.md](06-settings-and-export.plan.md) (the re-authentication check and its code page).

### Key files

| Area           | Files                                                                                |
| -------------- | ------------------------------------------------------------------------------------ |
| Accounts slice | `src/accounts/application/`, `src/accounts/infrastructure/` (stores, email renderer) |
| Settings       | the settings page from plan 06                                                       |

### Contracts

- **Use cases** (one file each): `requestEmailChange(session, newEmail)`, `completeEmailChangeByLink` and `completeEmailChangeByCode` (like sign-in, sharing a helper), `deleteAccount(session, typedEmail)`.
- **Requests:** the actions follow plan 03's pattern: a thin shell over a handler that takes the cookie jar and headers as interfaces, each command through `runCommand`. The deletion's line carries the deleted account's id, so the log shows when it went; neither address of an email change is logged.
- **Email kinds:** `email-change` (link and code, to the new address), `email-change-taken` (to a new address that has an account), `goodbye` (no link).
- **Domain and ports:** `Account.changeEmail(email, now)` returns the changed account, saved through `AccountRepository.save`; `AccountRepository` gains `delete`; `SessionRepository` gains `deleteAllForAccountExcept` ([0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)).
- **Copy:** `dashboard_settings_email_…`, `dashboard_settings_delete_…`, `email_email_change_…`, `email_goodbye_…`.

### Dependencies

- Plan 06.
- The user's artboards for the email change and delete flows: each phase waits for its own.

## Open questions and risks

| #   | Question or risk                                                                                       | Source          | Affects | Status                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------ | --------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A deleted account's username stays blocked for 6 months                                                | #13             | —       | Deferred: #28, which builds usernames                                                                                                                      |
| 2   | Deleting an account must also clear its KV entries and R2 objects once short links and bio pages exist | Plan 06, risk 2 | —       | Deferred: noted on #17 and #28; the account raises `account.deleted` for their handlers ([0021](../../../docs/decisions/0021-in-process-domain-events.md)) |

## Phase 1: Change the email

> Design: the email-change artboard (to be drawn by the user) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: an email change end to end on `bun run preview` with two verified addresses.

**Description:** Re-authentication, then confirmation by the new address, then the change and the end of the other sessions.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B1, B2, B3, B4): `src/accounts/application/change-email.acceptance.test.ts`, with the fakes: recent and old sign-ins, a taken address, the link and the code, other sessions ended
- [ ] Contract test: `changeEmail` and `endAllExcept`, fake and D1
- [ ] Component test (B1, B2): the email-change form and its states

**To-do:**

- [ ] `requestEmailChange`, `completeEmailChangeByLink` and `completeEmailChangeByCode`; `changeEmail` and `endAllExcept` on the stores
- [ ] The two email kinds and their copy, confirmed with the user
- [ ] The form in settings, the page that asks for the re-authentication code (first used here, and reused by phase 2), and the confirm page for the new address's link

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).

## Phase 2: Delete the account

> Design: the delete artboard (to be drawn by the user) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: a deletion end to end on `bun run preview`.

**Description:** Re-authentication, the typed email, the deletion and the goodbye email.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B5, B6, B7): `src/accounts/application/delete-account.acceptance.test.ts`, with the fakes: a wrong typed email, an old sign-in, the deletion, signing up again
- [ ] Contract test: `delete` on `AccountRepository`, fake and D1, with the cascade
- [ ] Component test (B5): the delete form says what is lost and needs the email typed

**To-do:**

- [ ] `deleteAccount`; `delete` on `AccountRepository`
- [ ] The `goodbye` email kind and the delete copy, confirmed with the user
- [ ] The delete form in settings; the action clears the cookie and redirects to `https://kode.eus/` (`http://localhost:<port>/` under `next dev`)
- [ ] Close #13 in the commit that finishes this plan (`Closes #13`), and check whether #10 can close

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] After deletion, the local D1 holds no row for the account.

## Next step

Phase 1, once the artboard exists: change the email. Run `/execute-plan .agents/plans/accounts`.
